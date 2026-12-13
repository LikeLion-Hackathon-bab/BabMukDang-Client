// vitest 설정 4개가 나눠 맡는 시험 파일. 모든 src 시험 파일은 정확히 한 묶음에 들어간다.
// stability는 나머지 전부(*.test.ts, *.test.tsx)를 맡으므로 새 시험이 어느 설정에도 안 걸리는 일이 없다(CQ-9).

/** 순수 함수(node) */
export const UNIT_TESTS = [
    'src/lib/**/*.test.ts',
    'src/components/**/*.test.ts'
]

/** 인증 경합(jsdom, 긴 제한 시간) */
export const AUTH_TESTS = [
    'src/apis/client.auth.test.ts',
    'src/apis/client.tabsync.test.ts',
    'src/apis/client.withdrawn.test.ts',
    'src/apis/client.suspended.test.ts',
    'src/apis/client.pushkey.test.ts',
    'src/apis/client.timeout.test.ts',
    'src/apis/suspensionAppeal.test.ts'
]

/** 고친 결함 회귀 중 컴포넌트 단위(jsdom) */
export const REGRESS_TESTS = ['src/**/*.regress.test.tsx']

/** 화면 안정성(jsdom): 위 셋을 뺀 나머지 */
export const STABILITY_TESTS = ['src/**/*.test.{ts,tsx}']
export const STABILITY_EXCLUDE = [
    ...UNIT_TESTS,
    ...AUTH_TESTS,
    ...REGRESS_TESTS
]
