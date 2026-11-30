import { defineConfig, loadEnv } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import path from 'path';
import svgr from 'vite-plugin-svgr';

export default defineConfig(({ mode }) => {
    // Загружаем .env из корня проекта ('../' — как в envDir)
    const env = loadEnv(mode, path.resolve(__dirname, '../'), '');

    return {
        plugins: [
            react(),
            babel({ presets: [reactCompilerPreset()] }),
            svgr(),
        ],
        envDir: '../',
        server: {
            host: true,
            port: process.env.APP_MODE === 'prod'
                ? Number(process.env.VITE_WEB_CLIENT_PROD_PORT)
                : Number(process.env.VITE_WEB_CLIENT_DEV_PORT),
            proxy: {
                '/api': {
                    target: env.VITE_SERVER_URL,
                    changeOrigin: true,
                    rewrite: (p) => p.replace(/^\/api/, ''),
                    ws: false,
                },
                '/resources': {
                    target: env.VITE_SERVER_URL,
                    changeOrigin: true,
                },
                '/socket.io': {
                    target: env.VITE_SERVER_URL,
                    ws: true,
                    changeOrigin: true,
                }
            },
        },
        resolve: {
            alias: {
                '@src': path.resolve(__dirname, './src'),
                '@api': path.resolve(__dirname, './src/api'),
                '@assets': path.resolve(__dirname, './src/assets'),
                '@context': path.resolve(__dirname, './src/context'),
                '@hooks': path.resolve(__dirname, './src/hooks'),
                '@pages': path.resolve(__dirname, './src/pages'),
                '@socket': path.resolve(__dirname, './src/socket'),
                '@stores': path.resolve(__dirname, './src/stores'),
                '@utils': path.resolve(__dirname, './src/utils'),
            },
        },
    };
});
