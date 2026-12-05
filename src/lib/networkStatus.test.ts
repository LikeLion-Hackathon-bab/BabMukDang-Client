import { afterEach, describe, expect, it } from 'vitest'
import {
    __setBrowserOnlineForTest,
    isBrowserOnline,
    pollWhileOnline,
    subscribeBrowserOnline
} from './networkStatus'

describe('연결된 동안에만 폴링(PW-04)', () => {
    afterEach(() => __setBrowserOnlineForTest(true))

    it('연결돼 있으면 주기를, 끊기면 false 를 준다', () => {
        const interval = pollWhileOnline(5000)
        __setBrowserOnlineForTest(true)
        expect(interval()).toBe(5000)
        __setBrowserOnlineForTest(false)
        expect(interval()).toBe(false)
    })

    it('바뀔 때만 알린다', () => {
        let calls = 0
        const off = subscribeBrowserOnline(() => calls++)
        __setBrowserOnlineForTest(false)
        __setBrowserOnlineForTest(false)
        __setBrowserOnlineForTest(true)
        off()
        __setBrowserOnlineForTest(false)
        expect(calls).toBe(2)
        expect(isBrowserOnline()).toBe(false)
    })
})
