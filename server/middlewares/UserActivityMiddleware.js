import User from '#models/User.js';

const lastUpdateCache = new Map();

// навесить данный миддлвар на сокет
// пользователь не удаляется из postgre, потому что есть связь с токеном. надо дать удалять пользователей вручную и удалять устаревшие токены автоматически

export default async function UserActivityMiddleware(req, res, next) {
    if (req.session.user) {
        const now = Date.now();
        const lastUpdate = lastUpdateCache.get(req.session.user.id) || 0;
        
        if (now - lastUpdate > 60000) {
            req.session.user.last_seen_at = now;
            lastUpdateCache.set(req.session.user.id, now);

            try {
                await (new User).updateUserLastSeenTime(req.session.user.id)
            } catch (err) {
                console.error('Ошибка обновления last_seen_at:', err);
            }
        }
    }
    next();
}