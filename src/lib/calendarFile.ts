// 달력 파일을 휴대폰 달력으로 넘긴다(C-UX13).
// 홈 화면에 올린 앱(standalone)에서는 파일 받기가 막히거나 아무 일도 안 일어날 때가 있다(특히 iOS).
// 그때는 공유 시트로 파일을 넘긴다. 브라우저에서는 바로 받는다: iOS Safari 는 받은 파일을 열면 '캘린더에 추가'
// 창을 연다(실기기 확인 필요). 안드로이드 Google 캘린더 앱은 .ics 를 못 열어 Google 캘린더 주소도 함께 보인다.
function isStandalone(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean }
    return (
        nav.standalone === true ||
        window.matchMedia?.('(display-mode: standalone)').matches === true
    )
}

function download(file: File) {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    // 바로 지우면 일부 브라우저가 받기 전에 주소를 잃는다
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export async function saveCalendarFile(
    file: File
): Promise<'shared' | 'downloaded' | 'cancelled'> {
    if (
        isStandalone() &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [file] })
    ) {
        try {
            await navigator.share({ files: [file], title: file.name })
            return 'shared'
        } catch (e) {
            // 사용자가 공유 시트를 닫은 것. 다른 오류면 파일 받기로 넘어간다
            if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
        }
    }
    download(file)
    return 'downloaded'
}

/** 공유 시트로 파일을 넘길 수 없는 곳(안드로이드 Chrome 은 text/calendar 공유를 막는다, PC 브라우저) */
export function prefersCalendarLink(): boolean {
    const android = /Android/i.test(navigator.userAgent)
    return android || typeof navigator.share !== 'function'
}
