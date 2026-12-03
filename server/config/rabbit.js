import amqp from 'amqplib';

let channel = null;

// producer
export const connectRabbitMQ = async () => {
    try {
        const connection = await amqp.connect(process.env.RABBITMQ_URL);
        channel = await connection.createChannel();
        const isDev = process.env.APP_MODE === 'dev';

        if (isDev) {
            try {
                await channel.deleteQueue('email_queue');
                await channel.deleteQueue('email_retry_queue');
                await channel.deleteQueue('email_dead_letter_queue');
                console.log('🗑️ [DEV] Старые очереди удалены');
            } catch (error) {
                console.log('🗑️ [DEV] Очередей для удаления не найдено');
            }
        }

        // 1. Создаем мертвую очередь (DLQ)
        await channel.assertQueue('email_dead_letter_queue', { durable: true });

        // 2. Создаем очередь для повторных попыток (с TTL)
        // Сообщения в ней лежат 5 секунд и потом автоматически возвращаются в основную очередь
        await channel.assertQueue('email_retry_queue', {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '', 
                'x-dead-letter-routing-key': 'email_queue', // Возврат в основную очередь
                'x-message-ttl': Number(process.env.RABBITMQ_TTL) * 1000 // Задержка 5 секунд перед повтором
            }
        });

        // 3. Создаем основную очередь с привязкой к DLQ
        await channel.assertQueue('email_queue', {
            durable: true, // { durable: true } означает, что очередь переживет перезапуск RabbitMQ
            arguments: {
                'x-dead-letter-exchange': '', 
                'x-dead-letter-routing-key': 'email_dead_letter_queue' // Куда шлем, если попытки кончились
            }
        });

        console.log('✅ RabbitMQ: Очереди email_queue, email_retry_queue и DLQ готовы');

        connection.on('close', () => {
            console.log('🔴 RabbitMQ соединение закрыто');
            channel = null;
        });

        return channel;
    } catch (error) {
        console.error('❌ Ошибка подключения к RabbitMQ:', error);
        throw error;
    }
};

export const getChannel = () => {
    if (!channel) throw new Error('RabbitMQ канал не инициализирован');
    return channel;
};