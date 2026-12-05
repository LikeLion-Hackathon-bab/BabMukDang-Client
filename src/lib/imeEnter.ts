// 한글·일본어 등 IME 로 글자를 조합하는 중에 누른 Enter 는 "글자 확정"이다. 보내기·검색으로 쓰면
// 같은 요청이 두 번 가거나(확정 전·후) 마지막 글자가 빠진다(AX-11).
// - 크롬·파이어폭스: 조합 중 keydown 의 isComposing 이 true
// - 사파리: 확정 Enter 에서 compositionend 가 keydown 보다 먼저 와 isComposing 이 false 이고 keyCode 가 229
// 그래서 둘 다 본다(Chrome for Developers "IME-safe enter-to-submit" 권장).
type KeyLike = {
    key: string
    keyCode?: number
    nativeEvent?: { isComposing?: boolean }
    isComposing?: boolean
}

export const isComposingKey = (e: KeyLike) =>
    !!(e.nativeEvent?.isComposing ?? e.isComposing) || e.keyCode === 229

// 조합 확정이 아닌 진짜 Enter 인지(Shift+Enter 줄바꿈은 제외)
export const isSubmitEnter = (e: KeyLike & { shiftKey?: boolean }) =>
    e.key === 'Enter' && !e.shiftKey && !isComposingKey(e)
