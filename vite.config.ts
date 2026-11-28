import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { configDefaults } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import svgr from 'vite-plugin-svgr'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { firebasePushSettingsFromEnv } from './src/lib/firebaseEnv'

// 서비스 워커는 import.meta.env 를 못 읽는다. src/firebase-messaging-sw.js 템플릿에
// VITE_FIREBASE_* 설정과 firebase 버전을 넣어 /firebase-messaging-sw.js 로 내보낸다(빌드: 산출물 파일, 개발: 미들웨어).
// 설정이 하나라도 비면 null 을 넣어 서비스 워커가 Firebase 초기화를 건너뛴다.
const FIREBASE_SW_FILE = 'firebase-messaging-sw.js'
const firebaseMessagingSw = (): Plugin => {
    let source = ''
    const render = (env: Record<string, unknown>) => {
        const template = readFileSync(
            new URL(`./src/${FIREBASE_SW_FILE}`, import.meta.url),
            'utf8'
        )
        const settings = firebasePushSettingsFromEnv(env)
        const version = (
            createRequire(import.meta.url)('firebase/package.json') as {
                version: string
            }
        ).version
        return template
            .replace(
                '= __FIREBASE_CONFIG__',
                `= ${JSON.stringify(settings ? settings.config : null)}`
            )
            .replace('= __FIREBASE_VERSION__', `= ${JSON.stringify(version)}`)
    }
    return {
        name: 'firebase-messaging-sw',
        configResolved(config) {
            source = render(config.env)
        },
        configureServer(server) {
            server.middlewares.use(`/${FIREBASE_SW_FILE}`, (_req, res) => {
                res.setHeader('Content-Type', 'text/javascript')
                res.setHeader('Cache-Control', 'no-cache')
                res.end(render(server.config.env))
            })
        },
        generateBundle() {
            this.emitFile({
                type: 'asset',
                fileName: FIREBASE_SW_FILE,
                source
            })
        }
    }
}

export default defineConfig({
    plugins: [
        firebaseMessagingSw(),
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
            devOptions: {
                enabled: true,
                type: 'module',
                navigateFallback: 'index.html'
            },
            workbox: {
                disableDevLogs: true,
                // 서비스 워커 소스맵도 배포하지 않는다
                sourcemap: false,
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
        // 소스맵을 만들지 않는다. 배포물(/assets/*.map)로 원본 코드가 공개되지 않게 한다
        sourcemap: false,
        minify: true,
        cssCodeSplit: true,
        cssMinify: true
    }
})
