// /firebase-messaging-sw.js 만들기(vite.config.ts 의 firebaseMessagingSw 플러그인이 부른다).
// 서비스 워커는 번들을 거치지 않는 classic script 라 import 를 못 쓴다. 알림 클릭 판단 함수(pushOpen.ts)는
// 타입을 지운 JS 를 받아 export 를 떼고 템플릿의 표시 줄 자리에 넣는다(C-GP4).

export const PUSH_OPEN_CORE_MARK = '// __PUSH_OPEN_CORE__'

/** 최상위 `export const|function` 의 export 를 뗀다. 남은 import·export 가 있으면 실패시킨다. */
export function stripEsmExports(js: string): string {
    const out = js.replace(/^export\s+(?=(?:const|let|function|class)\b)/gm, '')
    if (/^\s*(?:import|export)\b/m.test(out))
        throw new Error('서비스 워커에 넣을 코드에 import·export 가 남았어요')
    return out
}

export function renderFirebaseSw(
    template: string,
    values: { configJson: string; versionJson: string; pushOpenCoreJs: string }
): string {
    if (!template.includes(PUSH_OPEN_CORE_MARK))
        throw new Error(`템플릿에 ${PUSH_OPEN_CORE_MARK} 줄이 없어요`)
    const core = stripEsmExports(values.pushOpenCoreJs)
    // 치환 문자열 대신 함수를 넘긴다. 문자열이면 값 안의 $&·$' 같은 패턴을 String.replace 가 해석한다(보안 리뷰 N6).
    return template
        .replace('= __FIREBASE_CONFIG__', () => `= ${values.configJson}`)
        .replace('= __FIREBASE_VERSION__', () => `= ${values.versionJson}`)
        .replace(PUSH_OPEN_CORE_MARK, () => core)
}
