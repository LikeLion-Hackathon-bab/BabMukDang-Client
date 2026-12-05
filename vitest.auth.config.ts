import { defineConfig } from 'vitest/config'
import path from 'node:path'

// 인증 경합 회귀 전용 설정(vite.config.ts의 browser 모드·setup 파일과 분리)
export default defineConfig({
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        environment: 'jsdom',
        include: [
            'src/apis/client.auth.test.ts',
            'src/apis/client.tabsync.test.ts',
            'src/apis/client.withdrawn.test.ts',
            'src/apis/client.pushkey.test.ts',
            'src/apis/client.timeout.test.ts'
        ],
        testTimeout: 120_000,
        env: {
            VITE_SERVER_URL: 'http://api.test',
            VITE_BASE_API_URL: 'http://api.test/api/v1'
        }
    }
})
