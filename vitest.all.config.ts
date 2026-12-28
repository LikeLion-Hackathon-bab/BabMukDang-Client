import { defineConfig } from 'vitest/config'

// vitest 설정 4개(unit·stability·auth·regress)와 사장님 웹(owner)을 한 번에 돈다. 각 설정은 그대로 두고 project 로 묶는다.
// 따로 4번 띄우면 vitest 시작·변환을 4번 하고 앞 묶음이 끝나야 다음 묶음이 돈다. 한 번에 돌면 작업자를 나눠 쓴다.
// 커버리지도 네 묶음을 합쳐 하나로 낸다: npx vitest run -c vitest.all.config.ts --coverage
// 한 묶음만: npx vitest run -c vitest.all.config.ts --project auth (또는 예전처럼 -c vitest.auth.config.ts)
export default defineConfig({
    test: {
        projects: [
            'vitest.unit.config.ts',
            'vitest.stability.config.ts',
            'vitest.auth.config.ts',
            'vitest.regress.config.ts',
            'vitest.owner.config.ts'
        ],
        coverage: {
            provider: 'v8',
            include: ['src/**/*.{ts,tsx}'],
            exclude: [
                'src/**/*.test.{ts,tsx}',
                'src/**/*.d.ts',
                'src/mocks/**',
                'src/test/**'
            ],
            reporter: ['text-summary', 'json-summary', 'html'],
            reportsDirectory: 'coverage'
        }
    }
})
