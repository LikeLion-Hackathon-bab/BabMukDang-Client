// TM-1: 작성 시각은 '3분 전'으로 보이고, 정확한 시각은 title·dateTime·화면낭독기용 숨은 글자로 준다.
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RelativeTime } from './RelativeTime'

describe('RelativeTime (TM-1)', () => {
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
    })
    it('상대 시각과 정확한 시각을 함께 준다', () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-11-29T21:11:00Z'))
        const { container } = render(
            <RelativeTime value="2026-11-30T06:08:41" />
        )
        const t = container.querySelector('time')!
        expect(t.getAttribute('dateTime')).toBe('2026-11-29T21:08:41.000Z')
        expect(t.getAttribute('title')).toBe('2026년 11월 30일 오전 6:08')
        expect(t.textContent).toBe('2분 전 (2026년 11월 30일 오전 6:08)')
        expect(t.querySelector('.sr-only')?.textContent).toBe(
            ' (2026년 11월 30일 오전 6:08)'
        )
    })
    it('읽을 수 없는 값이면 그리지 않는다', () => {
        const { container } = render(<RelativeTime value="알 수 없음" />)
        expect(container.querySelector('time')).toBeNull()
    })
})
