import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

import { MeetingCard } from './MeetingCard'

const meeting = {
    id: 1,
    participants: [
        { userId: 1, name: '김민준' },
        { userId: 2, name: '최서연' }
    ],
    location: '검증로',
    // 서버 실제 형식(contracts/invitation-result.md §3)
    time: '1월 2일 13:00',
    restaurant: '확정 초밥집',
    isCompleted: false,
    restaurantType: '일식'
}

describe('내 밥약 카드(F65, 시안 1881:12892)', () => {
    afterEach(cleanup)

    it('서버 시각 원문 대신 날짜 칸에 날짜와 오후 h:mm 으로 보인다', () => {
        render(
            <MeetingCard
                meeting={meeting}
                onClick={() => {}}
            />
        )
        expect(screen.getByText('1월 2일')).toBeTruthy()
        expect(screen.getByText('오후 1:00')).toBeTruthy()
        expect(screen.queryByText(/0분/)).toBeNull()
        expect(screen.queryByText('1월 2일 13:00')).toBeNull()
    })

    it('식당·장소·참여자 수를 보이고, 채팅 버튼은 없다', () => {
        render(
            <MeetingCard
                meeting={meeting}
                onClick={() => {}}
            />
        )
        expect(screen.getByText('확정 초밥집')).toBeTruthy()
        expect(screen.getByText('검증로')).toBeTruthy()
        expect(screen.getByText('· 2')).toBeTruthy()
        expect(screen.getByText(/참여자 2명: 김민준, 최서연/)).toBeTruthy()
        expect(screen.getAllByRole('button')).toHaveLength(1)
        expect(screen.queryByText(/채팅/)).toBeNull()
    })

    it('참여자 사진이 있으면 사진, 없으면 기본 아바타', () => {
        const { container } = render(
            <MeetingCard
                meeting={{
                    ...meeting,
                    participants: [
                        {
                            userId: 1,
                            name: '김민준',
                            profileImageUrl: 'https://cdn.test/a.png'
                        },
                        { userId: 2, name: '최서연' }
                    ]
                }}
                onClick={() => {}}
            />
        )
        const imgs = container.querySelectorAll('img')
        expect(imgs.length).toBe(1)
        expect(imgs[0].getAttribute('src')).toBe('https://cdn.test/a.png')
        fireEvent.error(imgs[0])
        expect(container.querySelectorAll('img').length).toBe(0)
    })
})
