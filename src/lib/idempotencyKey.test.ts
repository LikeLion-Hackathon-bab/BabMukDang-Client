import { afterEach, describe, expect, it, vi } from 'vitest'
import { newIdempotencyKey } from './idempotencyKey'

describe('Idempotency-Key', () => {
    afterEach(() => vi.unstubAllGlobals())
    it('부를 때마다 다르고 64자 안이다', () => {
        const a = newIdempotencyKey()
        expect(a).not.toBe(newIdempotencyKey())
        expect(a.length).toBeLessThanOrEqual(64)
    })
    it('randomUUID 가 없으면(http) 난수 32자 16진수로 만든다', () => {
        vi.stubGlobal('crypto', {
            getRandomValues: (b: Uint8Array) => b.fill(171)
        })
        expect(newIdempotencyKey()).toBe('ab'.repeat(16))
    })
})
