export const AuthMiddleware = (req, res, next) => {
    const isAuthorized = req.session.user ? true : false;

    if (isAuthorized) {
        console.log(`[${new Date().toLocaleString()}] Запрос на: ${req.url}`);
        next();
    } else {
        // отдавать объект с ошибками, чтобы показывать пользователю
        // скорее всего нужно переделать везде, сделать универсально
        res.status(401).send('У вас нет доступа. Пожалуйста, войдите в систему.');
    }
};