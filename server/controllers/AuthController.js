import User from '#models/User.js';
import Token from '#models/Token.js';
import bcrypt from 'bcrypt';
import AuthFormValidation from '#validation/AuthForm.js';
import RegFormValidation from '#validation/RegForm.js';
import PassFormValidation from '#validation/PassForm.js';
import FieldsValidation from '#validation/FieldsValidation.js';
import { getChannel } from '#config/rabbit.js';

export default class AuthController {
    constructor() {}

    get_auth_user(request, response) {
        let user = {};

        if (request.session.user) {
            user = { ...request.session.user };
        }

        return response.status(200).type('application/json').send(user);
    }

    async authorize_user(request, response, next) {
        let validated = await (new AuthFormValidation).check(request.body);

        if (validated.success) {
            request.session.user = validated.user;
            request.session.save((err) => {
                if (err) return response.status(500).json({ error: 'Session save failed' });
                
                return response.status(200).type('application/json').send({
                    'validated': true,
                    'user': request.session.user,
                    'errors': validated.errors
                });
            });
        } else {
            return response.status(200).type('application/json').send({
                'validated': false,
                'user': null,
                'errors': validated.errors
            });
        }
    }

    async registrate_user(request, response, next) {
        let validated = await (new RegFormValidation).check(request.body);

        if(validated.success) {
            const password = await bcrypt.hash(validated.password.value, 10);
            const id = await (new User).createUser(request.body.name, validated.email.value, password);
            const url = this.create_url_link('verification', id);

            try {
                const channel = getChannel();
                const emailData = {
                    subject: 'registration',
                    to: validated.email.value,
                    url: url
                };

                channel.sendToQueue(
                    'email_queue', 
                    Buffer.from(JSON.stringify(emailData)),
                    { persistent: true }
                );

                validated.message = "Мы отправили вам письмо на электронную почту для завершения регистрации.";
                console.log('📧 Задача на отправку письма о регистрации добавлена в очередь');
            } catch (error) {
                validated.message = error.message;
                console.error('Ошибка добавления задачи в очередь:', error);
            }
        }

        return response.status(200).type('application/json').send({
            'validated': validated.success,
            'message': validated.message || '',
            'errors': validated.errors
        });
    }

    async restore_password(request, response, next) {
        let validated = await (new FieldsValidation).check_email_auth(request.body.email);

        if(validated.email.success) {
            const user = await (new User).findByEmail(validated.email.value);
            const url = this.create_url_link('change-password', user.id);

            try {
                const channel = getChannel();
                const emailData = {
                    subject: 'password_restore',
                    to: user.email,
                    url: url
                };

                channel.sendToQueue(
                    'email_queue', 
                    Buffer.from(JSON.stringify(emailData)),
                    { persistent: true }
                );

                validated.message = "Мы отправили вам письмо на электронную почту для сброса пароля.";
                console.log('📧 Задача на отправку письма о смене пароля добавлена в очередь');
            } catch (error) {
                validated.message = error.message;
                console.error('Ошибка добавления задачи в очередь:', error);
            }
        }

        return response.status(200).type('application/json').send({
            'validated': validated.email.success,
            'message': validated.message || '',
            'errors': validated.errors
        });
    }

    async change_password(request, response, next) {
        let validated = await (new PassFormValidation).check(request.body.password, request.body.confirm);

        if (validated.success) {
            const password = await bcrypt.hash(validated.password.value, 10);
            const user = await (new User).setNewPassword(request.body.id, password);

            request.session.user = user;
            request.session.save((err) => {
                if (err) return response.status(500).json({ error: 'Session save failed' });
                
                return response.status(200).type('application/json').send({
                    'validated': true,
                    'user': request.session.user,
                    'errors': validated.errors
                });
            });
        }
        
        return response.status(200).type('application/json').send({
            'validated': validated.success,
            'errors': validated.errors
        });
    }

    async verify_token(request, response, next) {
        const token = await (new Token).find(request.body.token, request.body.user_id);

        if (token && Date.now() - new Date(token.created_at).getTime() < 15 * 60 * 1000) {
            const user = await (new User).verifyUser(request.body.user_id);

            request.session.user = user;
            request.session.save((err) => {
                if (err) return response.status(500).json({ error: 'Session save failed' });
                
                return response.status(200).type('application/json').send({
                    'code': 'OK',
                    'result': process.env.APP_MODE === 'prod'
                        ? process.env.VITE_WEB_CLIENT_DOMAIN + ':' + process.env.VITE_WEB_CLIENT_PROD_PORT
                        : process.env.VITE_WEB_CLIENT_DOMAIN + ':' + process.env.VITE_WEB_CLIENT_DEV_PORT
                });
            });
        } else {
            return response.status(200).type('application/json').send({
                'code': 'ERROR',
                'result': 'Link has expired'
            });
        }
    }

    logout_user(request, response, next) {
        request.session.destroy((err) => {
            if (err) {
                console.error('Ошибка при уничтожении сессии:', err);
                return response.status(500).json({ error: 'Logout failed' });
            }
            
            response.clearCookie('sid');
            
            return response.status(200).type('application/json').send({
                'code': 'OK',
                'result': null
            });
        });
    }

    create_url_link(action, user_id) {
        const token = this.get_random_string(40);
        (new Token).create(token, user_id);

        let url = process.env.APP_MODE === 'prod'
            ? process.env.VITE_WEB_CLIENT_DOMAIN + ':' + process.env.VITE_WEB_CLIENT_PROD_PORT
            : process.env.VITE_WEB_CLIENT_DOMAIN + ':' + process.env.VITE_WEB_CLIENT_DEV_PORT;
        return url + `/${action}/${user_id}/${token}`;
    }

    get_random_string(length = 30) {
        const characters = '0123456789abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let string = '';

        for (let i = 0; i < length; i++) {
            let randomInt = Math.floor(Math.random() * characters.length);
            string += characters[randomInt];
        }

        return string;
    }
}