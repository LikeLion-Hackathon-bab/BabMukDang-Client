// C-UX13: 확정된 밥약 상세의 '달력에 넣기'. 브라우저는 .ics 를 받고, 홈 화면 앱은 공유 시트로 넘긴다.
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MeetingResponse } from '@/apis/meeting'
import { MeetingCalendarButton } from './MeetingCalendarButton'

const meeting = (over: Partial<MeetingResponse> = {}): MeetingResponse => ({
    id: 7,
    participants: [{ userId: 1, name: '민준' }],
    location: '강남역',
    time: '12월 13일 12:00',
    restaurant: '밥집',
    isCompleted: false,
    restaurantType: '한식',
    type: 'INVITATION',
    status: 'CONFIRMED',
    ...over
})

let created: Blob[] = []
let clicked: HTMLAnchorElement[] = []

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 12, 12, 0)))
    created = []
    clicked = []
    URL.createObjectURL = vi.fn((b: Blob) => {
        created.push(b)
        return 'blob:ics'
    })
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement
    ) {
        clicked.push(this)
    })
    window.matchMedia = vi.fn(() => ({ matches: false })) as never
})

afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(navigator, 'share')
    Reflect.deleteProperty(navigator, 'canShare')
})

describe('MeetingCalendarButton', () => {
    it('지난 약속·취소된 약속에는 버튼이 없다', () => {
        const { rerender } = render(
            <MeetingCalendarButton meeting={meeting({ status: 'CANCELLED' })} />
        )
        expect(screen.queryByRole('button', { name: '달력에 넣기' })).toBeNull()
        rerender(
            <MeetingCalendarButton meeting={meeting({ isCompleted: true })} />
        )
        expect(screen.queryByRole('button', { name: '달력에 넣기' })).toBeNull()
    })

    it('공유 시트가 없으면(안드로이드·PC) Google 캘린더 주소도 보인다', () => {
        render(<MeetingCalendarButton meeting={meeting()} />)
        const link = screen.getByRole('link', { name: 'Google 캘린더에 추가' })
        const url = new URL(link.getAttribute('href')!)
        expect(url.host).toBe('calendar.google.com')
        expect(url.searchParams.get('dates')).toBe(
            '20261213T030000Z/20261213T043000Z'
        )
    })

    it('공유 시트가 있는 아이폰에서는 Google 캘린더 주소를 보이지 않는다', () => {
        Object.defineProperty(navigator, 'share', {
            value: vi.fn(),
            configurable: true
        })
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'
        )
        render(<MeetingCalendarButton meeting={meeting()} />)
        expect(
            screen.queryByRole('link', { name: 'Google 캘린더에 추가' })
        ).toBeNull()
    })

    it('브라우저에서는 .ics 파일을 받는다', async () => {
        render(<MeetingCalendarButton meeting={meeting()} />)
        fireEvent.click(screen.getByRole('button', { name: '달력에 넣기' }))
        await waitFor(() => expect(clicked).toHaveLength(1))
        expect(clicked[0].download).toBe('밥약-12월13일.ics')
        expect(created[0].type).toContain('text/calendar')
        // jsdom Blob 에는 text() 가 없다
        const text = await new Promise<string>(resolve => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result))
            reader.readAsText(created[0])
        })
        expect(text).toContain('UID:meeting-invitation-7@babmukdang')
        expect(text).toContain('DTSTART:20261213T030000Z')
        expect(
            await screen.findByText(
                '달력 파일을 받았어요. 파일을 열면 달력에 들어가요.'
            )
        ).toBeTruthy()
    })

    it('홈 화면 앱에서는 공유 시트로 넘기고 파일을 따로 받지 않는다', async () => {
        window.matchMedia = vi.fn(() => ({ matches: true })) as never
        const share = vi.fn().mockResolvedValue(undefined)
        Object.assign(navigator, { share, canShare: () => true })
        render(<MeetingCalendarButton meeting={meeting()} />)
        fireEvent.click(screen.getByRole('button', { name: '달력에 넣기' }))
        await waitFor(() => expect(share).toHaveBeenCalledTimes(1))
        const file = share.mock.calls[0][0].files[0] as File
        expect(file.name).toBe('밥약-12월13일.ics')
        expect(clicked).toHaveLength(0)
    })

    it('공유 시트를 닫으면 아무것도 받지 않는다', async () => {
        window.matchMedia = vi.fn(() => ({ matches: true })) as never
        const share = vi
            .fn()
            .mockRejectedValue(
                Object.assign(new Error('x'), { name: 'AbortError' })
            )
        Object.assign(navigator, { share, canShare: () => true })
        render(<MeetingCalendarButton meeting={meeting()} />)
        fireEvent.click(screen.getByRole('button', { name: '달력에 넣기' }))
        await waitFor(() => expect(share).toHaveBeenCalled())
        expect(clicked).toHaveLength(0)
    })

    it('공유가 다른 이유로 실패하면 파일 받기로 넘어간다', async () => {
        window.matchMedia = vi.fn(() => ({ matches: true })) as never
        const share = vi.fn().mockRejectedValue(new TypeError('nope'))
        Object.assign(navigator, { share, canShare: () => true })
        render(<MeetingCalendarButton meeting={meeting()} />)
        fireEvent.click(screen.getByRole('button', { name: '달력에 넣기' }))
        await waitFor(() => expect(clicked).toHaveLength(1))
    })
})
