import '../env.js';
import amqp from 'amqplib';
import MailController from '#controllers/MailController.js';

const MAX_ATTEMPTS = 3;

// consumer
const startWorker = async () => {
    try {
        const connection = await amqp.connect(process.env.RABBITMQ_URL);
        const channel = await connection.createChannel();

        
        await channel.assertQueue('email_dead_letter_queue', { durable: true });
        
        await channel.assertQueue('email_retry_queue', {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '',
                'x-dead-letter-routing-key': 'email_queue',
                'x-message-ttl': Number(process.env.RABBITMQ_TTL) * 1000
            }
        });

        await channel.assertQueue('email_queue', {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '',
                'x-dead-letter-routing-key': 'email_dead_letter_queue'
            }
        });

        channel.prefetch(1); // забираем по 1 письму за раз (prefetch), чтобы не перегружать SMTP
        console.log('👷 Воркер запущен и ждет задачи...');

        channel.consume('email_queue', async (msg) => {
            if (msg !== null) {
                const emailData = JSON.parse(msg.content.toString());

                // Достаем текущее количество попыток из заголовков (или 0, если это первая)
                const attempts = msg.properties.headers?.['x-attempts'] || 0;

                console.log(`📥 Получена задача (попытка ${attempts + 1}):`, emailData.to);

                try {
                    const mailController = new MailController();
                    await mailController.send(
                        emailData.subject,
                        emailData.to,
                        emailData.url
                    );

                    // подтверждаем, что задача выполнена
                    channel.ack(msg);
                    console.log('✅ Письмо отправлено');
                } catch (error) {
                    console.error(`❌ Ошибка отправки (попытка ${attempts + 1}):`, error.message);
                    // если ошибка, возвращаем задачу в очередь (или удаляем, если она «мертвая»)
                    // channel.nack(msg, false, true); // вернуть в очередь
                    // channel.nack(msg, false, false); // удалить задачу (чтобы не зацикливаться)

                    if (attempts < MAX_ATTEMPTS - 1) {
                        // Если попытки еще есть — отправляем в retry_queue с новым счетчиком
                        channel.sendToQueue(
                            'email_retry_queue',
                            msg.content,
                            {
                                persistent: true, // сохраняем на диск
                                headers: {
                                    ...msg.properties.headers,
                                    'x-attempts': attempts + 1 // Увеличиваем счетчик
                                }
                            }
                        );

                        // Подтверждаем исходное сообщение (оно уже в retry_queue)
                        channel.ack(msg);
                        console.log(`⏳ Письмо отправлено в очередь повтора (осталось попыток: ${MAX_ATTEMPTS - (attempts + 1)})`);
                    } else {
                        // Попытки кончились — отправляем в мертвую очередь
                        // nack с параметром requeue: false -> RabbitMQ кинет в DLQ (т.к. мы настроили x-dead-letter)
                        channel.nack(msg, false, false);
                        console.log('💀 Письмо отправлено в мертвую очередь (DLQ)');
                    }
                }
            }
        });
    } catch (error) {
        console.error('Ошибка воркера:', error);
    }
};

startWorker();