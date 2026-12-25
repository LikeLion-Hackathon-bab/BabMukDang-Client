// C-QA14: 밀어서 지우기 안내로 카드를 살짝 밀었다 되돌린다. 멈춰도 반쯤 밀린 채 남지 않는다.
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', () => ({ TrashIcon: () => null }))

import { SwipeableCard } from './SwipeableCard'

const card = () =>
    screen.getByText('알림 내용').closest('div[style]') as HTMLElement

// jsdom 에는 matchMedia 가 없어 시험마다 넣는다
const reduced = (on: boolean) =>
    vi.stubGlobal(
        'matchMedia',
        (q: string) =>
            ({
                matches: on && q.includes('reduce'),
                media: q,
                addEventListener: () => {},
                removeEventListener: () => {}
            }) as unknown as MediaQueryList
    )

describe('SwipeableCard 살짝 밀기(C-QA14)', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('밀었다가 되돌아온다', () => {
        reduced(false)
        render(
            <SwipeableCard peek>
                <p>알림 내용</p>
            </SwipeableCard>
        )
        act(() => vi.advanceTimersByTime(600))
        expect(card().style.transform).toBe('translateX(-48px)')
        act(() => vi.advanceTimersByTime(1000))
        expect(card().style.transform).toBe('translateX(0px)')
    })

    it('동작 줄이기 설정이면 움직이지 않는다', () => {
        reduced(true)
        render(
            <SwipeableCard peek>
                <p>알림 내용</p>
            </SwipeableCard>
        )
        act(() => vi.advanceTimersByTime(2000))
        expect(card().style.transform).toBe('translateX(0px)')
    })

    it('밀린 채로 안내가 꺼지면 되돌린다', () => {
        reduced(false)
        const { rerender } = render(
            <SwipeableCard peek>
                <p>알림 내용</p>
            </SwipeableCard>
        )
        act(() => vi.advanceTimersByTime(600))
        expect(card().style.transform).toBe('translateX(-48px)')
        rerender(
            <SwipeableCard peek={false}>
                <p>알림 내용</p>
            </SwipeableCard>
        )
        expect(card().style.transform).toBe('translateX(0px)')
    })

    it('밀기 전에 키보드로 연 카드는 그대로 둔다', () => {
        reduced(false)
        render(
            <SwipeableCard
                peek
                deleteLabel="새 댓글 알림 삭제하기">
                <p>알림 내용</p>
            </SwipeableCard>
        )
        act(() =>
            screen
                .getByRole('button', { name: '새 댓글 알림 삭제하기' })
                .focus()
        )
        act(() => vi.advanceTimersByTime(2000))
        expect(card().style.transform).toBe('translateX(-90px)')
    })
})
