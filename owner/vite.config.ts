import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import svgr from 'vite-plugin-svgr'
import { fileURLToPath } from 'node:url'
import {
    RUNTIME_CONFIG_PATH,
    runtimeConfigJson
} from '../src/lib/runtimeConfigFile'

// 사장님 웹(밥먹댕 사장님). 같은 저장소·같은 node_modules 를 쓰고, 화면 부품은 src 에서 그대로 가져온다.
// 빌드: 저장소 맨 위에서 npm run build:owner → owner/dist
const ownerDir = fileURLToPath(new URL('.', import.meta.url))
const repoDir = fileURLToPath(new URL('..', import.meta.url))
const appSrc = fileURLToPath(new URL('../src', import.meta.url))
const ownerSrc = fileURLToPath(new URL('./src', import.meta.url))

// 사진 올리기(Socket presign)가 읽는 /runtime-config.json. 본 앱과 같은 값으로 만든다.
const RUNTIME_CONFIG_FILE = RUNTIME_CONFIG_PATH.slice(1)
const runtimeConfigFile = (): Plugin => {
    let source: string | null = null
    return {
        name: 'owner-runtime-config',
        configResolved(config) {
            source = runtimeConfigJson(config.env)
        },
        configureServer(server) {
            server.middlewares.use(RUNTIME_CONFIG_PATH, (_req, res, next) => {
                const body = runtimeConfigJson(server.config.env)
                if (!body) return next()
                res.setHeader('Content-Type', 'application/json')
                res.setHeader('Cache-Control', 'no-cache')
                res.end(body)
            })
        },
        generateBundle() {
            if (!source) return
            this.emitFile({
                type: 'asset',
                fileName: RUNTIME_CONFIG_FILE,
                source
            })
        }
    }
}

export default defineConfig({
    root: ownerDir,
    // .env 는 본 앱과 같은 곳(저장소 맨 위)에서 읽는다
    envDir: repoDir,
    publicDir: 'public',
    plugins: [
        runtimeConfigFile(),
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
            // 등록은 src/lib/ownerSw.ts 가 한다(새 버전 안내를 띄우려고)
            injectRegister: false,
            workbox: {
                disableDevLogs: true,
                sourcemap: false,
                skipWaiting: true,
                clientsClaim: true,
                globIgnores: ['**/node_modules/**/*', RUNTIME_CONFIG_FILE],
                // 로그인 콜백·API 는 index.html 로 돌리지 않고 서버로 보낸다
                navigateFallbackDenylist: [
                    /^\/oauth2\//,
                    /^\/login\/oauth2\//,
                    /^\/api\//
                ]
            },
            filename: 'service-worker.js',
            includeManifestIcons: true,
            manifest: {
                name: '밥먹댕 사장님',
                short_name: '밥먹댕 사장님',
                id: '/',
                description: '가게 소식 올리기와 쿠폰 확인',
                theme_color: '#ffffff',
                background_color: '#ffffff',
                display: 'standalone',
                orientation: 'portrait',
                start_url: '/',
                scope: '/',
                icons: [
                    {
                        src: '/owner_logo.svg',
                        sizes: 'any',
                        type: 'image/svg+xml'
                    },
                    {
                        src: '/icons/icon-192.png',
                        sizes: '192x192',
                        type: 'image/png'
                    },
                    {
                        src: '/icons/icon-512.png',
                        sizes: '512x512',
                        type: 'image/png'
                    },
                    {
                        src: '/icons/icon-maskable-512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable'
                    }
                ],
                categories: ['business', 'food'],
                lang: 'ko',
                dir: 'ltr'
            }
        })
    ],
    resolve: {
        alias: [
            { find: '@owner', replacement: ownerSrc },
            { find: '@', replacement: appSrc }
        ]
    },
    server: {
        host: '0.0.0.0',
        port: 3002
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        assetsDir: 'assets',
        sourcemap: false,
        rollupOptions: {
            // 본 앱과 같은 규칙: SVG 컴포넌트와 다시 내보내기만 하는 index.ts 는 쓰지 않으면 버린다
            treeshake: {
                moduleSideEffects: (id, external) =>
                    external ||
                    !(
                        /\.svg\?react$/.test(id) ||
                        /\/src\/.*\/index\.ts$/.test(id)
                    ),
                manualPureFunctions: ['withIconProps']
            },
            output: {
                manualChunks(id) {
                    if (id.includes('commonjsHelpers')) return 'vendor-react'
                    if (
                        /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(
                            id
                        )
                    )
                        return 'vendor-react'
                    return undefined
                }
            }
        }
    }
})
