import { describe, expect, it, vi } from 'vitest'

// noticeStore 는 화면 안내 저장소다. 여기서는 등록 시점만 본다
vi.mock('@/store/noticeStore', () => ({
    useNoticeStore: { getState: () => ({}) }
}))

const { afterPageSettles, REGISTER_DELAY_MS } = await import(
    './serviceWorkerRegistration'
)

// 서비스워커 precache 내려받기가 첫 화면(피드 API·첫 사진)과 대역을 나누지 않게 늦게 등록한다(C-PF3)
function fakeWindow(withIdle = true) {
    const calls: string[] = []
    let onLoad: (() => void) | null = null
    let timer: (() => void) | null = null
    let idle: (() => void) | null = null
    const win = {
        addEventListener: (_type: 'load', fn: () => void) => {
            calls.push('load-listener')
            onLoad = fn
        },
        setTimeout: (fn: () => void, ms: number) => {
            calls.push(`timeout:${ms}`)
            timer = fn
        },
        requestIdleCallback: withIdle
            ? (fn: () => void, opts: { timeout: number }) => {
                  calls.push(`idle:${opts.timeout}`)
                  idle = fn
              }
            : undefined
    }
    return {
        win,
        calls,
        fireLoad: () => onLoad?.(),
        fireTimer: () => timer?.(),
        fireIdle: () => idle?.()
    }
}

describe('afterPageSettles', () => {
    it('load → 3초 → 한가할 때 순서로 기다린 뒤 실행한다', () => {
        const run = vi.fn()
        const w = fakeWindow()
        afterPageSettles(run, w.win, { readyState: 'interactive' })
        expect(w.calls).toEqual(['load-listener'])
        w.fireLoad()
        expect(w.calls).toEqual([
            'load-listener',
            `timeout:${REGISTER_DELAY_MS}`
        ])
        w.fireTimer()
        expect(run).not.toHaveBeenCalled()
        w.fireIdle()
        expect(run).toHaveBeenCalledTimes(1)
    })
    it('load 가 이미 지났으면 바로 3초를 센다', () => {
        const run = vi.fn()
        const w = fakeWindow()
        afterPageSettles(run, w.win, { readyState: 'complete' })
        expect(w.calls).toEqual([`timeout:${REGISTER_DELAY_MS}`])
    })
    it('requestIdleCallback 이 없으면(사파리) 3초 뒤 바로 실행한다', () => {
        const run = vi.fn()
        const w = fakeWindow(false)
        afterPageSettles(run, w.win, { readyState: 'complete' })
        w.fireTimer()
        expect(run).toHaveBeenCalledTimes(1)
    })
})
