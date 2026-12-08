import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { REGRESS_TESTS } from './vitest.groups'

// 고친 결함 회귀 시험 중 컴포넌트 단위(jsdom). 화면 흐름은 e2e/regress(Playwright).
// 실행: npm run test:regress:unit
export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        name: 'regress',
        environment: 'jsdom',
        include: REGRESS_TESTS
    }
})
