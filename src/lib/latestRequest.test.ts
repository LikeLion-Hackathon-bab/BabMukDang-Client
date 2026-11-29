import { describe, expect, it } from 'vitest'

import { createLatestGuard } from './latestRequest'

describe('createLatestGuard', () => {
    it('나중에 시작한 요청만 최신으로 본다', () => {
        const guard = createLatestGuard()
        const first = guard.next()
        const second = guard.next()
        expect(first()).toBe(false)
        expect(second()).toBe(true)
    })

    it('요청이 하나뿐이면 최신이다', () => {
        const guard = createLatestGuard()
        const only = guard.next()
        expect(only()).toBe(true)
    })

    it('cancel 뒤에는 앞선 요청의 응답을 버린다', () => {
        const guard = createLatestGuard()
        const pending = guard.next()
        guard.cancel()
        expect(pending()).toBe(false)
    })
})
