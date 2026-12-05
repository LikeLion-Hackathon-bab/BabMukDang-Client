import { describe, expect, it, vi } from 'vitest'
import type { ComponentType } from 'react'
import { pageLoader } from './lazyPage'

const Page: ComponentType = () => null
const tick = () => new Promise(r => setTimeout(r, 0))

describe('지연 로딩 페이지(PW-02·PF-04)', () => {
    it('이름 있는 export 를 default 로 감싼다', async () => {
        const f = pageLoader(async () => ({ HomeX: Page }), 'HomeX')
        await expect(f()).resolves.toEqual({ default: Page })
    })

    it('새로고침 중이라 undefined 가 오면 오류 없이 기다린다', async () => {
        const f = pageLoader(
            async () => undefined as unknown as { X: ComponentType },
            'X'
        )
        let settled = false
        f().then(
            () => (settled = true),
            () => (settled = true)
        )
        await tick()
        await tick()
        expect(settled).toBe(false)
    })

    it('미리 받기와 실제 그리기가 같은 요청을 나눠 쓰고, 실패하면 다음에 다시 받는다', async () => {
        const load = vi
            .fn<() => Promise<{ X: ComponentType }>>()
            .mockRejectedValueOnce(new Error('net'))
            .mockResolvedValue({ X: Page })
        const f = pageLoader(load, 'X')
        await expect(f()).rejects.toThrow('net')
        await tick()
        const a = f()
        const b = f()
        expect(a).toBe(b)
        await expect(a).resolves.toEqual({ default: Page })
        expect(load).toHaveBeenCalledTimes(2)
    })
})
