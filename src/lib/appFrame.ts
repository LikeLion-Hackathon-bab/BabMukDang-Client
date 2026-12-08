// main.css의 --app-max-width와 같은 값. 태블릿·PC에서 앱은 이 폭으로 가운데에 보인다(MB-05).
export const APP_MAX_WIDTH = 480

// 앱 틀의 실제 폭(px). 휴대폰에서는 화면 폭과 같다.
export function appWidth() {
    return Math.min(window.innerWidth, APP_MAX_WIDTH)
}
