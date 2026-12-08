import { defineConfig } from 'vitest/config'
import path from 'node:path'
import { UNIT_TESTS } from './vitest.groups'

// 순수 함수 단위 시험(서버 시각 KST 해석 등). vite.config.ts의 browser 모드와 분리
export default defineConfig({
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        name: 'unit',
        environment: 'node',
        include: UNIT_TESTS
    }
})
