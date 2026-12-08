// 앱 버전은 vite.config.ts 의 define 이 넣는다. 시험처럼 값이 없으면 빈 문자열.
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION || ''
// 빌드 커밋은 index.html 의 <meta name="app-commit"> 에서 읽는다(C-PF1). JS 에 넣으면 배포마다 청크 이름이 모두 바뀐다.
// 개발 서버·시험처럼 meta 가 없으면 빈 문자열.
export const APP_COMMIT: string = readBuildCommit()

export function readBuildCommit(
    doc: Document | undefined = globalThis.document
): string {
    return (
        doc
            ?.querySelector('meta[name="app-commit"]')
            ?.getAttribute('content')
            ?.trim() ?? ''
    )
}

/** 문의에 함께 보낼 버전 문자열(최대 32자). 예: '1.0.0 (abc1234)' */
export function appVersionLabel(
    version = APP_VERSION,
    commit = APP_COMMIT
): string {
    if (!version) return ''
    return (commit ? `${version} (${commit})` : version).slice(0, 32)
}
