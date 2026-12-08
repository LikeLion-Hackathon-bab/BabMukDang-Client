// 닫힌 공고 시트의 스크롤 영역이 Tab 초점을 받지 않게 스크롤을 끄는지(C-AX2). 실행: npm run test:regress:unit
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BottomSheet } from './BottomSheet'

afterEach(cleanup)

const scrollArea = () =>
    document.querySelector('[data-sheet-scroll]') as HTMLElement

describe('공고 시트 스크롤 영역 (C-AX2)', () => {
    it('닫혀 있으면 스크롤하지 않고, 열면 스크롤한다', () => {
        render(
            <BottomSheet>
                <input aria-label="메시지" />
            </BottomSheet>
        )
        expect(scrollArea().className).toContain('overflow-hidden')
        expect(scrollArea().className).not.toContain('overflow-y-auto')
        act(() =>
            screen.getByRole('button', { name: '공고 패널 열기' }).click()
        )
        expect(scrollArea().className).toContain('overflow-y-auto')
        act(() =>
            screen.getByRole('button', { name: '공고 패널 닫기' }).click()
        )
        expect(scrollArea().className).toContain('overflow-hidden')
    })
})
