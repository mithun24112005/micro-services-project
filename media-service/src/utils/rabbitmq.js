import amqp from 'amqplib';
import logger from './logger.js';

let connection=null;
let channel=null;

const EXCHANGE_NAME = 'facebook_events';

async function connectToRabbitMQ() {
    try {
        connection = await amqp.connect(process.env.RABBITMQ_URL);
        channel = await connection.createChannel();
        await channel.assertExchange(EXCHANGE_NAME, 'direct', { durable: true });
        logger.info('Connected to RabbitMQ');
    } catch (error) {
        logger.error('Failed to connect to RabbitMQ', { error: error.message, stack: error.stack });
        throw error;
    }
}

async function publishToRabbitMQ(routingKey, message) {
    if (!channel) {
        await connectToRabbitMQ();
    }
    channel.publish(EXCHANGE_NAME, routingKey, Buffer.from(JSON.stringify(message)), { persistent: true });
    logger.info(`Message published to RabbitMQ with routing key: ${routingKey}`);
}

async function consumeFromRabbitMQ(routingKey, callback) {
    if (!channel) {
        await connectToRabbitMQ();
    }
    const q = await channel.assertQueue('media-service.post-deleted', { durable: true });
    await channel.bindQueue(q.queue, EXCHANGE_NAME, routingKey);
    await channel.consume(q.queue, async (msg) => {
        if (msg) {
            try {
                const messageContent = JSON.parse(msg.content.toString());
                await callback(messageContent);
                channel.ack(msg);
            } catch (error) {
                logger.error(`Failed to process ${routingKey} event`, { error: error.message, stack: error.stack });
                channel.nack(msg, false, true);
            }
        }
    }, { noAck: false });
    logger.info(`Consuming messages from RabbitMQ with routing key: ${routingKey}`);
}

export {connectToRabbitMQ, publishToRabbitMQ, consumeFromRabbitMQ};