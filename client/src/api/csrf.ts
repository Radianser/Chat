import axios from "axios";

let csrfToken: string | null = null;
let csrfPromise: Promise<string> | null = null;

// 1. Функция получения токена (без интерсепторов)
export const getCsrfToken = async (forceRefresh = false): Promise<string> => {
    if (csrfToken && !forceRefresh) return csrfToken;
    
    if (csrfPromise) return csrfPromise;
    
    csrfPromise = (async (): Promise<string> => {
        try {
            const response = await axios.get<{ csrfToken: string }>('/api/csrf-token', {
                withCredentials: true
            });
            
            const token = response.data.csrfToken;
            
            if (!token) {
                throw new Error('CSRF token is empty');
            }
            
            csrfToken = token;
            // console.log('🔑 CSRF токен получен:', token.substring(0, 10) + '...');
            return token;
        } catch (error) {
            console.error('❌ Ошибка получения CSRF токена:', error);
            throw error;
        } finally {
            csrfPromise = null;
        }
    })();
    
    return csrfPromise;
};

// 2. Функция принудительного получения токена
export const refreshCsrfToken = async (): Promise<string> => {
    csrfToken = null;
    return getCsrfToken(true);
};

// 3. Интерсептор запросов
axios.interceptors.request.use(async (config) => {
    const method = config.method?.toUpperCase() || 'GET';
    
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        const token = await getCsrfToken();
        config.headers['x-csrf-token'] = token;
    }
    
    config.withCredentials = true;
    return config;
});

// 4. Интерсептор ответов (с защитой от циклов)
axios.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (
            error.response?.status === 403 &&
            !originalRequest._retry &&
            originalRequest.url !== '/api/csrf-token'
        ) {
            originalRequest._retry = true;

            try {
                const newToken = await refreshCsrfToken();
                originalRequest.headers['x-csrf-token'] = newToken;
                return axios(originalRequest);
            } catch (refreshError) {
                console.error('Не удалось обновить CSRF токен:', refreshError);
                return Promise.reject(error);
            }
        }

        return Promise.reject(error);
    }
);