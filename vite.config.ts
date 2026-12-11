import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { configDefaults } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import svgr from 'vite-plugin-svgr'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { firebasePushSettingsFromEnv } from './src/lib/firebaseEnv'
import { cdnPreconnectTags } from './src/lib/cdnPreconnect'
import { makeAppCssNonBlocking } from './src/lib/appCssHtml'
import {
    RUNTIME_CONFIG_PATH,
    runtimeConfigJson
} from './src/lib/runtimeConfigFile'
import { renderFirebaseSw } from './src/lib/firebaseSwTemplate'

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
        const configJson = JSON.stringify(settings ? settings.config : null)
        const versionJson = JSON.stringify(version)
        // 알림 클릭 판단 함수(src/lib/pushOpen.ts)를 JS 로 바꿔 서비스 워커에 넣는다(C-GP4)
        const pushOpenCoreJs = ts.transpileModule(
            readFileSync(
                new URL('./src/lib/pushOpen.ts', import.meta.url),
                'utf8'
            ),
            {
                compilerOptions: {
                    target: ts.ScriptTarget.ES2020,
                    module: ts.ModuleKind.ESNext,
                    removeComments: false
                }
            }
        ).outputText
        return renderFirebaseSw(template, {
            configJson,
            versionJson,
            pushOpenCoreJs
        })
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

// 소켓·presign 서버 주소를 번들 밖 /runtime-config.json 으로도 내보낸다(C-FU1, 보안 RX-3, src/lib/runtimeConfig.ts).
// 서버 IP 가 바뀌어도 열어 둔 탭의 앱이 이 파일(늘 최신 배포, no-cache)을 먼저 읽어 새 주소로 간다.
// 값은 VITE_WEBSOCKET_URL 그대로다. 비었으면 만들지 않는다(앱은 env 값을 쓴다).
const RUNTIME_CONFIG_FILE = RUNTIME_CONFIG_PATH.slice(1)
const runtimeConfigFile = (): Plugin => {
    let source: string | null = null
    return {
        name: 'runtime-config',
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

// 첫 사진(LCP)을 받는 CDN 에 미리 연결한다(C-PF6, src/lib/cdnPreconnect.ts). VITE_CDN_URL 이 없으면 넣지 않는다.
const cdnPreconnect = (): Plugin => {
    let env: Record<string, unknown> = {}
    return {
        name: 'cdn-preconnect',
        configResolved(config) {
            env = config.env
        },
        transformIndexHtml: () => cdnPreconnectTags(env)
    }
}

// 첫 화면 CSS 가 그림을 막지 않게 한다(C-SP2, src/lib/appCss.ts). main.tsx 가 시트가 붙은 뒤에 앱을 그린다.
// dev 서버는 CSS 를 JS 로 넣어서 해당 없다. order 'post' 라 vite 가 시트 태그를 넣은 뒤에 바꾼다.
const appCssNonBlocking = (): Plugin => ({
    name: 'app-css-non-blocking',
    apply: 'build',
    transformIndexHtml: {
        order: 'post',
        handler: html => makeAppCssNonBlocking(html)
    }
})

// 운영 빌드에서 console.log·console.debug 호출을 지운다. 화면 곳곳에 남은 디버그 로그가
// 프로필·초대 목록·글 본문 같은 사용자 데이터를 브라우저 콘솔에 찍고 있었다. warn·error는 남긴다.
// 개발 서버와 vitest(serve)에는 적용하지 않는다.
const dropDebugLogs = (): Plugin => ({
    name: 'drop-debug-logs',
    apply: 'build',
    config: () => ({ esbuild: { pure: ['console.log', 'console.debug'] } })
})

// 버전 정보 화면에 보일 앱 버전(package.json)과 빌드 커밋. 커밋은 배포 환경(Vercel·GitHub Actions)이 줄 때만 넣는다.
const appVersion = (
    JSON.parse(
        readFileSync(new URL('./package.json', import.meta.url), 'utf8')
    ) as { version: string }
).version
const buildCommit = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    ''
).slice(0, 7)

// 빌드 커밋은 JS 가 아니라 index.html 의 <meta name="app-commit"> 에 넣는다(C-PF1, src/lib/appVersion.ts 가 읽는다).
// define 으로 넣으면 import.meta.env 객체를 통째로 쓰는 청크(index·firebase 등)에 커밋이 박히고,
// 그 청크를 import 하는 청크의 파일 이름까지 연달아 바뀐다. 코드가 같아도 배포마다 청크 100여 개가 새 이름이 되어
// 장기 캐시(/assets immutable)와 서비스워커 precache 가 매번 다시 받았다. index.html 은 no-cache 라 늘 새로 받는다.
// 커밋이 바뀌면 index.html 이 바뀌므로 서비스워커도 새로 깔리고 새 버전 안내(Client#243)는 그대로 뜬다.
const buildCommitMeta = (): Plugin => ({
    name: 'build-commit-meta',
    transformIndexHtml: () =>
        buildCommit
            ? [
                  {
                      tag: 'meta',
                      attrs: { name: 'app-commit', content: buildCommit },
                      injectTo: 'head'
                  }
              ]
            : []
})

export default defineConfig({
    define: {
        'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion)
    },
    plugins: [
        dropDebugLogs(),
        buildCommitMeta(),
        firebaseMessagingSw(),
        runtimeConfigFile(),
        react(),
        tailwindcss(),
        cdnPreconnect(),
        appCssNonBlocking(),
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
                // 서비스워커(service-worker.js, workbox-*.js)의 .map 도 만들지 않는다.
                sourcemap: false,
                // injectRegister:false 이면 플러그인이 autoUpdate 기본값(skipWaiting·clientsClaim)을 넣지 않는다.
                // 빼면 배포 뒤 새 서비스워커가 waiting 에 머물러 옛 청크를 계속 내준다. 5c2fd4d 와 같게 명시한다.
                skipWaiting: true,
                clientsClaim: true,
                // Firebase 서비스워커는 자기 scope(/firebase-cloud-messaging-push-scope)로 따로 등록·갱신된다.
                // 앱 서비스워커(scope /)의 precache 에 넣을 이유가 없어 뺀다.
                // runtime-config.json 은 늘 서버에서 새로 받아야 한다(C-FU1). 기본 glob 에도 json 은 없지만 분명히 뺀다.
                globIgnores: [
                    '**/node_modules/**/*',
                    FIREBASE_SW_FILE,
                    RUNTIME_CONFIG_FILE
                ],
                // OAuth 콜백·API 내비게이션은 index.html로 돌리지 않고 서버로 보낸다.
                navigateFallbackDenylist: [
                    /^\/oauth2\//,
                    /^\/login\/oauth2\//,
                    /^\/api\//,
                    /^\/CREDITS-/
                ]
            },
            // generateSW 모드라 workbox 가 service-worker.js 를 새로 만든다. src 에 손으로 쓴 서비스워커는 없다.
            filename: 'service-worker.js',
            includeManifestIcons: true,
            manifest: {
                name: '밥먹댕',
                short_name: '밥먹댕',
                id: '/',
                description: '친구와 즉흥적으로 밥 약속을 잡는 밥먹댕',
                theme_color: '#ffffff',
                background_color: '#ffffff',
                display: 'standalone',
                orientation: 'portrait',
                start_url: '/',
                scope: '/',
                // SVG만 있으면 일부 안드로이드·iOS가 아이콘을 못 쓴다. PNG 192·512와 maskable을 함께 둔다(MB-06)
                icons: [
                    {
                        src: '/app_logo.svg',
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
        // 소스맵을 만들지 않는다. 'hidden' 이어도 .map 파일이 dist 에 남아 /assets/*.js.map 으로 공개된다(5차 리뷰 minor).
        // 소스맵을 올리는 오류 추적 도구가 없다. 붙이게 되면 'hidden' 으로 만든 뒤 업로드하고 dist 에서 지운다.
        sourcemap: false,
        minify: true,
        cssCodeSplit: true,
        cssMinify: true,
        rollupOptions: {
            // 첫 화면 묶음(index)에 지연 로딩 페이지만 쓰는 코드가 같이 들어가지 않게 한다(CQ-7).
            // Rollup은 모듈 맨 위에서 함수를 부르면(forwardRef, createContext 등) 부수 효과가 있다고 보고,
            // 그 모듈을 import 하는 모든 곳에 끌어온다. 아래 두 종류는 컴포넌트를 만들기만 하고 바깥을 바꾸지 않는다.
            // - *.svg?react: SVG를 컴포넌트로 바꾼 모듈. 챌린지 그림 8장(약 140KB)이 graphics 묶음을 거쳐 첫 화면에 들어갔다
            // - src/**/index.ts: 다시 내보내기만 하는 묶음 파일. 쓰지 않는 내보내기를 따라가 소켓 코드까지 끌어오지 않게 한다
            // 실제 부수 효과가 있는 파일(main.tsx, main.css, apis/client.ts 인터셉터 등)은 기본값 그대로 둔다.
            treeshake: {
                moduleSideEffects: (id, external) =>
                    external ||
                    !(
                        /\.svg\?react$/.test(id) ||
                        /\/src\/.*\/index\.ts$/.test(id)
                    ),
                // 아이콘 묶음의 withIconProps(아이콘)는 감싼 컴포넌트를 돌려줄 뿐이라, 아무도 쓰지 않는 아이콘은 버린다
                manualPureFunctions: ['withIconProps']
            },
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
