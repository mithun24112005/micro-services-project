import amqp from 'amqplib';
import logger from './logger.js';

let connection=null;
let channel=null;

const EXCHANGE_NAME = 'facebook_events';

async function connectToRabbitMQ() {
    try {
        connection = await amqp.connect(process.env.RABBITMQ_URL);
        channel = await connection.createConfirmChannel();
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
    await channel.waitForConfirms();
    logger.info(`Message published to RabbitMQ with routing key: ${routingKey}`);
}

async function consumeFromRabbitMQ(routingKey, callback) {
    if (!channel) {
        await connectToRabbitMQ();
    }
    const q = await channel.assertQueue('', { exclusive: true });
    await channel.bindQueue(q.queue, EXCHANGE_NAME, routingKey);
    await channel.consume(q.queue, callback, { noAck: true });
}

export {connectToRabbitMQ, publishToRabbitMQ, consumeFromRabbitMQ};