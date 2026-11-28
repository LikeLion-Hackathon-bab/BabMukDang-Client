import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

import { MeetingCard } from './MeetingCard'

describe('내 밥약 카드 시각(F65)', () => {
    afterEach(cleanup)

    it('서버 시각 원문 대신 한국어 날짜·시각으로 보인다', () => {
        render(
            <MeetingCard
                meeting={{
                    id: 1,
                    participants: [{ userId: 2, name: '최서연' }],
                    location: '검증로',
                    time: '2027-01-02T13:00',
                    restaurant: '확정 초밥집',
                    isCompleted: false,
                    restaurantType: '일식'
                }}
                onClick={() => {}}
            />
        )
        expect(screen.getByText(/1월 2일 오후 1시 0분/)).toBeTruthy()
        expect(screen.queryByText(/2027-01-02T13:00/)).toBeNull()
    })
})
