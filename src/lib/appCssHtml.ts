// 앱 CSS(131KB, 대부분 Pretendard @font-face)가 <link rel="stylesheet"> 라 받는 동안 첫 그림을 막았다.
// 그동안 index.html 의 로고(C-PF4, style 속성만 씀)도 그려지지 않았다(느린 3G /login 5.5초).
// 빌드 때 시트를 media="print" 로 바꿔 그림을 막지 않게 하고, 앱은 시트가 붙은 뒤에만 그린다(C-SP2).
// 그래서 꾸밈 없는 화면(FOUC)은 나오지 않는다. 인라인 onload 를 쓰지 않으므로 CSP script-src 'self' 그대로다.

export const APP_CSS_ID = 'app-css'

// vite 가 index.html 에 넣는 첫 화면 시트 한 줄. 모양이 바뀌어 맞지 않으면 HTML 을 그대로 둔다(지금처럼 막는 시트).
const ENTRY_CSS =
    /<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/

/**
 * 첫 화면 시트를 그림을 막지 않는 형태로 바꾼다.
 * preload 는 print 시트가 가장 낮은 우선순위로 밀려 늦게 오는 것을 막는다.
 */
export const makeAppCssNonBlocking = (html: string): string =>
    html.replace(
        ENTRY_CSS,
        (_all, href: string) =>
            `<link rel="preload" as="style" crossorigin href="${href}">` +
            `<link rel="stylesheet" crossorigin href="${href}" media="print" id="${APP_CSS_ID}">`
    )
