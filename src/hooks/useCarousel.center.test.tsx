import { act, cleanup, render } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type React from 'react'
import { useCarousel } from './useCarousel'

// 앱 틀 390px, 카드 280px로 잰다고 친다(jsdom은 배치를 하지 않아 offsetWidth가 늘 0).
const CONTAINER = 390
const CARD = 280
let restore: PropertyDescriptor | undefined
beforeAll(() => {
    restore = Object.getOwnPropertyDescriptor(
        HTMLElement.prototype,
        'offsetWidth'
    )
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
        configurable: true,
        get(this: HTMLElement) {
            if (this.dataset.role === 'container') return CONTAINER
            if (this.dataset.role === 'card') return CARD
            return 0
        }
    })
    globalThis.ResizeObserver ??= class {
        observe() {}
        disconnect() {}
        unobserve() {}
    } as unknown as typeof ResizeObserver
})
afterAll(() => {
    if (restore)
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', restore)
})
afterEach(cleanup)

let last: { translateX: number; goToIndex: (index: number) => void } = {
    translateX: NaN,
    goToIndex: () => {}
}
function Probe({ count }: { count: number }) {
    const { containerRef, cardRef, translateX, currentIndex, goToIndex } =
        useCarousel({ itemCount: count, initialPosition: 0 })
    last = { translateX, goToIndex }
    return (
        <div
            data-role="container"
            ref={containerRef as React.RefObject<HTMLDivElement>}>
            {Array.from({ length: count }, (_, i) => (
                <div
                    key={i}
                    data-role="card"
                    ref={
                        i === currentIndex
                            ? (cardRef as React.RefObject<HTMLDivElement>)
                            : null
                    }
                />
            ))}
        </div>
    )
}

const center = (i: number) => (CONTAINER - CARD) / 2 - i * (CARD + 16)

describe('공고 캐러셀 가운데 정렬', () => {
    it('목록이 비었다가 공고 1개가 오면 카드를 가운데에 둔다', () => {
        const { rerender } = render(<Probe count={0} />)
        rerender(<Probe count={1} />)
        // 예전에는 카드 폭 0으로 계산한 195(카드 왼쪽 끝이 가운데)에 멈췄다
        expect(last.translateX).toBe(center(0))
    })

    it('옆 카드로 옮기면 그 카드를 정확히 가운데에 둔다(간격 절반 8px 어긋남 없음)', () => {
        render(<Probe count={3} />)
        act(() => last.goToIndex(1))
        expect(last.translateX).toBe(center(1))
    })

    it('목록이 줄면 범위 안의 마지막 카드를 가운데에 둔다', () => {
        const { rerender } = render(<Probe count={3} />)
        act(() => last.goToIndex(2))
        rerender(<Probe count={1} />)
        expect(last.translateX).toBe(center(0))
    })
})
