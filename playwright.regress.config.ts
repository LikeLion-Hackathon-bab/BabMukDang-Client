import { defineConfig, devices } from '@playwright/test'

// 고친 결함 회귀 시험(e2e/regress). 실제 서버 없이 dev 서버 + page.route 가짜 응답으로 돈다.
// 실행: npm run test:regress:e2e
// 설치된 Chromium 을 쓰려면 PW_CHROMIUM_PATH=/경로/chrome 을 준다(없으면 Playwright 기본 브라우저).
const PORT = 4317
export default defineConfig({
    testDir: './e2e/regress',
    timeout: 30_000,
    fullyParallel: true,
    retries: process.env.CI ? 1 : 0,
    reporter: [['list']],
    use: {
        ...devices['Desktop Chrome'],
        baseURL: `http://127.0.0.1:${PORT}`,
        viewport: { width: 393, height: 852 },
        locale: 'ko-KR',
        timezoneId: 'Asia/Seoul',
        serviceWorkers: 'block',
        trace: 'off',
        launchOptions: process.env.PW_CHROMIUM_PATH
            ? { executablePath: process.env.PW_CHROMIUM_PATH }
            : {}
    },
    webServer: {
        command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
        url: `http://127.0.0.1:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
        env: {
            VITE_SERVER_URL: 'http://api.regress.test',
            VITE_BASE_API_URL: 'http://api.regress.test/api/v1',
            VITE_WEBSOCKET_URL: 'http://ws.regress.test',
            VITE_CDN_URL: 'http://cdn.regress.test',
            VITE_DEMO_LOGIN: 'true'
        }
    }
})
