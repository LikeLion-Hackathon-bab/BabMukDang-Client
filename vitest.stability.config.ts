import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { STABILITY_EXCLUDE, STABILITY_TESTS } from './vitest.groups'

// 화면 안정성 회귀 설정(소켓 리스너 정리·오류 경계·중복 클릭·댓글 실패 등).
// unit·auth·regress가 맡지 않는 src 시험 파일을 모두 돈다(묶음은 vitest.groups.ts).
// 실행: npx vitest run -c vitest.stability.config.ts
export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        name: 'stability',
        environment: 'jsdom',
        include: STABILITY_TESTS,
        exclude: [...configDefaults.exclude, ...STABILITY_EXCLUDE]
    }
})
