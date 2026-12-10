import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'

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

// main.css 의 색 토큰으로 WCAG 대비를 잰다(C-FU4)
const cssColor = (token: string) => {
    const css = readFileSync('src/main.css', 'utf8')
    const hit = css.match(
        new RegExp(`--color-${token}:\\s*(#[0-9a-f]{6})`, 'i')
    )
    if (!hit) throw new Error(`no color ${token}`)
    return hit[1]
}
const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
}

describe('밥약 카드 배지 대비(C-FU4)', () => {
    afterEach(cleanup)

    it('참석 확인 배지 글자는 바탕 위 4.5:1 이상', () => {
        render(
            <MeetingCard
                meeting={{ ...meeting, canConfirmAttendance: true }}
                onClick={() => {}}
            />
        )
        const badge = screen.getByText('참석 확인')
        const text = /text-(primary-\d+)/.exec(badge.className)?.[1]
        const bg = /bg-(primary-\d+)/.exec(badge.className)?.[1]
        expect(text && bg).toBeTruthy()
        expect(
            contrast(cssColor(text as string), cssColor(bg as string))
        ).toBeGreaterThanOrEqual(4.5)
    })
})
