import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { configDefaults } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import svgr from 'vite-plugin-svgr'

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
        svgr({
            include: '**/*.svg?react',
            svgrOptions: {
                ref: true,
                expandProps: 'end',
                replaceAttrValues: {
                    strokecolor: '{props.strokecolor}',
                    bgcolor: '{props.bgcolor}',
                    fillcolor: '{props.fillcolor}'
                }
            }
        }),
        VitePWA({
            registerType: 'autoUpdate',
            // 서비스워커는 App.tsx의 register()(src/lib/serviceWorkerRegistration.ts)가 등록한다.
            // 플러그인이 <head>에 넣는 registerSW.js는 같은 파일을 한 번 더 등록하면서 첫 화면을 막는 동기 스크립트라 끈다.
            injectRegister: false,
            devOptions: {
                enabled: true,
                type: 'module',
                navigateFallback: 'index.html'
            },
            workbox: {
                disableDevLogs: true,
                // OAuth 콜백·API 내비게이션은 index.html로 돌리지 않고 서버로 보낸다.
                navigateFallbackDenylist: [
                    /^\/oauth2\//,
                    /^\/login\/oauth2\//,
                    /^\/api\//
                ]
            },
            srcDir: './src',
            filename: 'service-worker.js',
            includeManifestIcons: true,
            manifest: {
                name: '밥먹댕',
                short_name: '밥먹댕',
                id: '/',
                description: '밥먹댕은 밥먹댕 댕',
                theme_color: '#2563eb',
                background_color: '#ffffff',
                display: 'standalone',
                orientation: 'portrait',
                start_url: '/',
                scope: '/',
                icons: [
                    {
                        src: '/app_logo.svg',
                        sizes: 'any',
                        type: 'image/svg+xml'
                    }
                ],
                categories: ['food', 'group'],
                lang: 'ko',
                dir: 'ltr'
            }
        })
    ],
    resolve: {
        alias: [{ find: '@', replacement: '/src' }]
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './src/test/setup.ts',
        exclude: [...configDefaults.exclude, 'e2e/**', 'src/mocks/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html']
        },
        browser: {
            enabled: true
        }
    },
    server: {
        host: '0.0.0.0',
        port: 3001
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: true,
        minify: true,
        cssCodeSplit: true,
        cssMinify: true
    }
})
