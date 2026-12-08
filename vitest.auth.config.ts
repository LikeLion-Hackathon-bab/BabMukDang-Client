import { defineConfig } from 'vitest/config'
import path from 'node:path'
import { AUTH_TESTS } from './vitest.groups'

// 인증 경합 회귀 전용 설정(vite.config.ts의 browser 모드·setup 파일과 분리)
export default defineConfig({
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        name: 'auth',
        environment: 'jsdom',
        include: AUTH_TESTS,
        testTimeout: 120_000,
        env: {
            VITE_SERVER_URL: 'http://api.test',
            VITE_BASE_API_URL: 'http://api.test/api/v1'
        }
    }
})
