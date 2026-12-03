import '../env.js';
import Token from '#models/Token.js';

export const cleanupExpiredTokens = async () => {
    try {
        const result = await (new Token).deleteByTime(Number(process.env.APP_TOKEN_TTL));
        console.log(`🧹 Очищено просроченных токенов: ${result}`);
    } catch (error) {
        console.error('Ошибка очистки токенов:', error);
    }
};

console.log(`🧹 Воркер очистки токенов запущен (каждые ${process.env.APP_TOKEN_TTL} минут)`);

setInterval(() => {
    cleanupExpiredTokens().catch(error => console.error('Ошибка в воркере cleanupWorker:', error));
}, Number(process.env.APP_TOKEN_TTL) * 60 * 1000);