import { afterEach, describe, expect, it, vi } from 'vitest'
import { APP_MAX_WIDTH, appWidth } from './appFrame'

describe('appWidth', () => {
    afterEach(() => vi.unstubAllGlobals())
    it('휴대폰에서는 화면 폭', () => {
        vi.stubGlobal('window', { innerWidth: 375 })
        expect(appWidth()).toBe(375)
    })
    it('태블릿·PC에서는 최대 폭', () => {
        vi.stubGlobal('window', { innerWidth: 1440 })
        expect(appWidth()).toBe(APP_MAX_WIDTH)
    })
})
