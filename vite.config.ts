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
                // injectRegister:false 이면 플러그인이 autoUpdate 기본값(skipWaiting·clientsClaim)을 넣지 않는다.
                // 빼면 배포 뒤 새 서비스워커가 waiting 에 머물러 옛 청크를 계속 내준다. 5c2fd4d 와 같게 명시한다.
                skipWaiting: true,
                clientsClaim: true,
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
        // 소스맵은 만들되(오류 추적용) 배포 JS에 sourceMappingURL 을 넣지 않는다.
        sourcemap: 'hidden',
        minify: true,
        cssCodeSplit: true,
        cssMinify: true,
        rollupOptions: {
            output: {
                // 잘 바뀌지 않는 큰 라이브러리를 앱 코드와 다른 파일로 나눈다. 배포마다 바뀌는 건 앱 청크뿐이라
                // 재방문·서비스워커 갱신 때 라이브러리 청크는 캐시를 그대로 쓴다.
                manualChunks(id) {
                    // CJS 변환 도우미는 React 청크에 둔다. 다른 청크에 두면 vendor-react ↔ vendor가
                    // 서로 import하는 순환이 생겨 첫 화면이 하얗게 멈춘다(2026-11-28 측정 중 재현).
                    if (id.includes('commonjsHelpers')) return 'vendor-react'
                    if (!id.includes('/node_modules/')) return undefined
                    if (
                        /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(
                            id
                        )
                    )
                        return 'vendor-react'
                    if (/\/node_modules\/(@firebase|firebase|idb)\//.test(id))
                        return 'vendor-firebase'
                    if (
                        /\/node_modules\/(socket\.io-client|socket\.io-parser|engine\.io-client|engine\.io-parser|@socket\.io)\//.test(
                            id
                        )
                    )
                        return 'vendor-socket'
                    // 나머지 라이브러리는 Rollup에 맡긴다. 첫 화면이 쓰면 index에, 한 페이지만 쓰면
                    // 그 페이지 청크에(exifr → SearchRestaurantPage, react-day-picker → DatePage) 들어간다.
                    return undefined
                }
            }
        }
    }
})
