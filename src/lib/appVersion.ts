// 빌드 때 vite.config.ts 의 define 이 넣는다. 시험처럼 값이 없으면 빈 문자열.
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION || ''
export const APP_COMMIT: string = import.meta.env.VITE_APP_COMMIT || ''

/** 문의에 함께 보낼 버전 문자열(최대 32자). 예: '1.0.0 (abc1234)' */
export function appVersionLabel(
    version = APP_VERSION,
    commit = APP_COMMIT
): string {
    if (!version) return ''
    return (commit ? `${version} (${commit})` : version).slice(0, 32)
}
