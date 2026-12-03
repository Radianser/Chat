import User from '#models/User.js';

const lastUpdateCache = new Map();

export default async function UserActivityMiddleware(req, res, next) {
    if (req.session.user) {
        req.session.user.last_seen_at = Date.now();
        try {
            await userActivitySocketTracker(req.session.user.id);
        } catch (error) {
            console.error('Не удалось обновить активность:', error);
        }
    }
    next();
}

export async function userActivitySocketTracker(userId) {
    if (!userId) return;

    const now = Date.now();
    const lastUpdate = lastUpdateCache.get(String(userId)) || 0;
    
    if (now - lastUpdate > 60000) {
        lastUpdateCache.set(String(userId), now);

        try {
            return await (new User).updateUserLastSeenTime(Number(userId))
        } catch (error) {
            console.error('Ошибка обновления last_seen_at в userActivitySocketTracker:', error);
            throw error;
        }
    }
}