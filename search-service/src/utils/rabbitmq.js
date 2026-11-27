import amqp from 'amqplib';
import logger from './logger.js';

let connection=null;
let channel=null;

const EXCHANGE_NAME = 'facebook_events';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connectToRabbitMQ(retries = 5, delayMs = 2000) {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            connection = await amqp.connect(process.env.RABBITMQ_URL);
            channel = await connection.createChannel();
            await channel.assertExchange(EXCHANGE_NAME, 'direct', { durable: true });
            logger.info('Connected to RabbitMQ');
            return;
        } catch (error) {
            logger.error(`Failed to connect to RabbitMQ (attempt ${attempt}/${retries})`, {
                error: error.message,
                stack: error.stack,
            });
            if (attempt === retries) {
                throw error;
            }
            await sleep(delayMs);
        }
    }
}

async function consumeFromRabbitMQ(handlers) {
    if (!channel) {
        await connectToRabbitMQ();
    }
    const q = await channel.assertQueue('search-service.post-created', { durable: true });
    const routingKeys = Object.keys(handlers);
    for (const routingKey of routingKeys) {
        await channel.bindQueue(q.queue, EXCHANGE_NAME, routingKey);
    }
    await channel.consume(q.queue, async (msg) => {
        if (msg) {
            try {
                const routingKey = msg.fields.routingKey;
                const handler = handlers[routingKey];
                if (!handler) {
                    throw new Error(`No handler registered for ${routingKey}`);
                }
                const messageContent = JSON.parse(msg.content.toString());
                await handler(messageContent);
                channel.ack(msg);
            } catch (error) {
                logger.error('Failed to process post event', { error: error.message, stack: error.stack });
                channel.nack(msg, false, true);
            }
        }
    }, { noAck: false });
    logger.info(`Consuming post events from RabbitMQ: ${routingKeys.join(', ')}`);
}

export {connectToRabbitMQ, consumeFromRabbitMQ};