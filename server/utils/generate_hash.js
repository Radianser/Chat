// node server/utils/generate_hash.js
import bcrypt from 'bcrypt';

const password = '123456';

async function generateHash() {
    try {
        const hash = await bcrypt.hash(password, 10);
        console.log('Пароль:', password);
        console.log('Хеш:', hash);
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

generateHash();