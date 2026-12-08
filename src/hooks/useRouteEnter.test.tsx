import { render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useRouteEnter } from './useRouteEnter'

function Probe({ routeKey }: { routeKey: string }) {
    const ref = useRef<HTMLElement>(null)
    useRouteEnter(ref, routeKey)
    return <main ref={ref} />
}

function setReducedMotion(reduce: boolean) {
    window.matchMedia = vi.fn().mockReturnValue({ matches: reduce })
}

describe('useRouteEnter: 화면 바뀔 때 흐렸다 보이기', () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }))
    HTMLElement.prototype.animate = animate as unknown as HTMLElement['animate']
    afterEach(() => animate.mockClear())

    it('첫 화면에는 하지 않고, 주소가 바뀌면 투명도만 바꾼다', () => {
        setReducedMotion(false)
        const { rerender } = render(<Probe routeKey="/" />)
        expect(animate).not.toHaveBeenCalled()
        rerender(<Probe routeKey="/matching" />)
        expect(animate).toHaveBeenCalledTimes(1)
        const [frames] = animate.mock.calls[0] as unknown as [Keyframe[]]
        // transform 을 쓰면 안쪽 fixed 버튼이 자리를 잃는다
        expect(frames.every(f => !('transform' in f))).toBe(true)
        expect(frames[0].opacity).toBe(0)
    })

    it('같은 주소로 다시 그리면 하지 않는다', () => {
        setReducedMotion(false)
        const { rerender } = render(<Probe routeKey="/" />)
        rerender(<Probe routeKey="/" />)
        expect(animate).not.toHaveBeenCalled()
    })

    it('동작 줄이기를 켠 기기에서는 하지 않는다', () => {
        setReducedMotion(true)
        const { rerender } = render(<Probe routeKey="/" />)
        rerender(<Probe routeKey="/profile" />)
        expect(animate).not.toHaveBeenCalled()
    })
})
