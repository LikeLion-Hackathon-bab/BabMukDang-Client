import { describe, expect, it, vi } from 'vitest'
import { appCssReady } from './appCss'
import { APP_CSS_ID, makeAppCssNonBlocking } from './appCssHtml'

// 첫 화면 CSS 비차단 로드(C-SP2)
const BUILT = [
    '<script type="module" crossorigin src="/assets/index-uxQwuFqy.js"></script>',
    '<link rel="modulepreload" crossorigin href="/assets/vendor-react-D05pI6m_.js">',
    '<link rel="stylesheet" crossorigin href="/assets/index-CHIMIVkl.css">'
].join('\n')

describe('makeAppCssNonBlocking', () => {
    it('첫 화면 시트를 preload + print 시트로 바꾼다', () => {
        const out = makeAppCssNonBlocking(BUILT)
        expect(out).toContain(
            '<link rel="preload" as="style" crossorigin href="/assets/index-CHIMIVkl.css">'
        )
        expect(out).toContain(
            `<link rel="stylesheet" crossorigin href="/assets/index-CHIMIVkl.css" media="print" id="${APP_CSS_ID}">`
        )
        expect(out).not.toContain(
            '<link rel="stylesheet" crossorigin href="/assets/index-CHIMIVkl.css">'
        )
        // 스크립트 태그는 그대로
        expect(out).toContain(
            '<script type="module" crossorigin src="/assets/index-uxQwuFqy.js"></script>'
        )
    })

    it('모양이 다르면 HTML 을 그대로 둔다', () => {
        const html =
            '<link rel="stylesheet" href="/assets/index-CHIMIVkl.css" crossorigin>'
        expect(makeAppCssNonBlocking(html)).toBe(html)
        const page =
            '<link rel="stylesheet" crossorigin href="/assets/Page-1.css">'
        expect(makeAppCssNonBlocking(page)).toBe(page)
    })

    it('값 안의 $ 패턴을 해석하지 않는다', () => {
        const html =
            '<link rel="stylesheet" crossorigin href="/assets/index-$&.css">'
        expect(makeAppCssNonBlocking(html)).toContain(
            'href="/assets/index-$&.css" media="print"'
        )
    })
})

type Listener = () => void
const fakeLink = (sheet: unknown) => {
    const listeners: Record<string, Listener[]> = {}
    return {
        media: 'print',
        sheet,
        addEventListener: (type: string, fn: Listener) => {
            ;(listeners[type] ||= []).push(fn)
        },
        fire: (type: string) => listeners[type]?.forEach(fn => fn())
    }
}
const docWith = (link: ReturnType<typeof fakeLink> | null) => ({
    getElementById: (id: string) => (id === APP_CSS_ID ? link : null)
})
const settled = async (p: Promise<void>) => {
    let done = false
    void p.then(() => (done = true))
    await Promise.resolve()
    await Promise.resolve()
    return done
}

describe('appCssReady', () => {
    it('시트가 없으면(dev 서버) 바로 끝난다', async () => {
        expect(await settled(appCssReady(docWith(null)))).toBe(true)
    })

    it('이미 받은 시트는 all 로 붙이고 바로 끝난다', async () => {
        const link = fakeLink({})
        expect(await settled(appCssReady(docWith(link)))).toBe(true)
        expect(link.media).toBe('all')
    })

    it('받는 중이면 load 까지 기다린다', async () => {
        const link = fakeLink(null)
        const p = appCssReady(docWith(link))
        expect(link.media).toBe('all')
        expect(await settled(p)).toBe(false)
        link.fire('load')
        expect(await settled(p)).toBe(true)
    })

    it('실패해도 앱은 그린다', async () => {
        const link = fakeLink(null)
        const p = appCssReady(docWith(link))
        link.fire('error')
        expect(await settled(p)).toBe(true)
    })

    it('끝내 안 오면 정한 시간 뒤 끝난다', async () => {
        vi.useFakeTimers()
        try {
            const link = fakeLink(null)
            const p = appCssReady(docWith(link), 10_000)
            expect(await settled(p)).toBe(false)
            vi.advanceTimersByTime(10_000)
            expect(await settled(p)).toBe(true)
        } finally {
            vi.useRealTimers()
        }
    })
})
