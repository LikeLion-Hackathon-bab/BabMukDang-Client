// 빌드가 print 로 바꿔 둔 앱 시트(src/lib/appCssHtml.ts)를 화면에 붙이고 기다린다(C-SP2).
import { APP_CSS_ID } from './appCssHtml'

type SheetLink = {
    media: string
    sheet: unknown
    addEventListener: (type: 'load' | 'error', fn: () => void) => void
}

type DocLike = {
    getElementById: (id: string) => SheetLink | null
}

// 시트가 끝내 안 오면(망이 멈춤) 이만큼 기다린 뒤 그린다. 흰 화면보다 꾸밈 없는 화면이 낫다.
export const APP_CSS_WAIT_MS = 10_000

/**
 * 앱 시트를 화면(all)에 붙이고, 다 받을 때까지 기다린다.
 * 시트가 없거나(dev 서버, 바꾸지 못한 빌드) 이미 받았으면 바로 끝난다. 실패해도 끝난다(앱은 그린다).
 */
export const appCssReady = (
    doc: DocLike = document as unknown as DocLike,
    waitMs = APP_CSS_WAIT_MS
): Promise<void> => {
    const link = doc.getElementById(APP_CSS_ID)
    if (!link) return Promise.resolve()
    link.media = 'all'
    if (link.sheet) return Promise.resolve()
    return new Promise(resolve => {
        const done = () => resolve()
        link.addEventListener('load', done)
        link.addEventListener('error', done)
        setTimeout(done, waitMs)
    })
}
