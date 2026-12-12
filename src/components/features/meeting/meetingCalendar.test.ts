import { describe, expect, it } from 'vitest'

import type { MeetingResponse } from '@/apis/meeting'
import {
    canAddToCalendar,
    googleCalendarUrl,
    meetingIcs,
    meetingIcsFileName,
    meetingStart
} from './meetingCalendar'

// 2026-12-12 21:00 KST
const NOW = new Date(Date.UTC(2026, 11, 12, 12, 0))

const meeting = (over: Partial<MeetingResponse> = {}): MeetingResponse => ({
    id: 12,
    participants: [
        { userId: 1, name: '민준' },
        { userId: 2, name: '서연' }
    ],
    location: '강남역',
    time: '12월 13일 12:00',
    restaurant: '밥집',
    isCompleted: false,
    restaurantType: '한식',
    type: 'ANNOUNCEMENT',
    status: 'CONFIRMED',
    ...over
})

describe('meetingStart', () => {
    it('한국 시각 벽시계를 UTC 로 바꾼다(12:00 KST = 03:00Z)', () => {
        expect(meetingStart('12월 13일 12:00', NOW)?.toISOString()).toBe(
            '2026-12-13T03:00:00.000Z'
        )
    })

    it('연도가 없으면 어제 이후 처음 오는 날: 12월에 본 1월 3일은 다음 해', () => {
        expect(meetingStart('1월 3일 09:30', NOW)?.toISOString()).toBe(
            '2027-01-03T00:30:00.000Z'
        )
    })

    it('반년 넘게 남은 약속도 올해가 아니라 앞으로 오는 날로 본다', () => {
        // 1월에 본 8월 약속: 가장 가까운 해로 보면 지난해 8월이 된다
        const jan = new Date(Date.UTC(2027, 0, 2, 0, 0))
        expect(meetingStart('8월 1일 12:00', jan)?.toISOString()).toBe(
            '2027-08-01T03:00:00.000Z'
        )
        // 6월에 본 다음 해 1월 약속
        const jun = new Date(Date.UTC(2026, 5, 10, 0, 0))
        expect(meetingStart('1월 5일 12:00', jun)?.toISOString()).toBe(
            '2027-01-05T03:00:00.000Z'
        )
    })

    it('오늘 앞서 지난 약속은 오늘 날짜 그대로 본다(하루 여유)', () => {
        const evening = new Date(Date.UTC(2026, 11, 13, 12, 0)) // 12-13 21:00 KST
        expect(meetingStart('12월 13일 12:00', evening)?.toISOString()).toBe(
            '2026-12-13T03:00:00.000Z'
        )
    })

    it('ISO(한국 시각) 값도 읽는다', () => {
        expect(meetingStart('2026-12-13T12:00:00', NOW)?.toISOString()).toBe(
            '2026-12-13T03:00:00.000Z'
        )
    })

    it('시각이 없으면 null', () => {
        expect(meetingStart('12월 13일', NOW)).toBeNull()
        expect(meetingStart('곧', NOW)).toBeNull()
    })
})

describe('canAddToCalendar', () => {
    it('다가오는 확정 약속만', () => {
        expect(canAddToCalendar(meeting(), NOW)).toBe(true)
        expect(canAddToCalendar(meeting({ status: 'CANCELLED' }), NOW)).toBe(
            false
        )
        expect(canAddToCalendar(meeting({ isCompleted: true }), NOW)).toBe(
            false
        )
        expect(canAddToCalendar(meeting({ time: '12월 13일' }), NOW)).toBe(
            false
        )
        // 이틀 전에 끝난 약속
        expect(
            canAddToCalendar(meeting({ time: '12월 10일 12:00' }), NOW)
        ).toBe(false)
    })
})

describe('meetingIcs', () => {
    it('같은 약속은 같은 UID, 1시간 30분, 1시간 전 알림, 밥약 주소', () => {
        const ics = meetingIcs(meeting(), {
            now: NOW,
            origin: 'https://app.example'
        })!.replace(/\r\n /g, '')
        expect(ics).toContain('UID:meeting-announcement-12@babmukdang')
        expect(ics).toContain('DTSTART:20261213T030000Z')
        expect(ics).toContain('DTEND:20261213T043000Z')
        expect(ics).toContain('SUMMARY:밥약: 밥집')
        expect(ics).toContain('LOCATION:밥집\\, 강남역')
        expect(ics).toContain(
            'DESCRIPTION:함께: 민준\\, 서연\\n밥약 보기: https://app.example/meeting?type=ANNOUNCEMENT&id=12'
        )
        expect(ics).toContain(
            'URL:https://app.example/meeting?type=ANNOUNCEMENT&id=12'
        )
        expect(ics).toContain('TRIGGER:-PT60M')
    })

    it('그룹 초대 밥약은 UID 가 공고 밥약과 겹치지 않는다', () => {
        const ics = meetingIcs(meeting({ type: 'INVITATION_GROUP' }), {
            now: NOW
        })!
        expect(ics).toContain('UID:meeting-invitation_group-12@babmukdang')
    })

    it('식당 이름이 없으면 제목은 밥약, 장소만', () => {
        const ics = meetingIcs(meeting({ restaurant: '' }), { now: NOW })!
        expect(ics).toContain('SUMMARY:밥약\r\n')
        expect(ics).toContain('LOCATION:강남역\r\n')
    })

    it('파일 이름', () => {
        expect(meetingIcsFileName(meeting())).toBe('밥약-12월13일.ics')
    })
})

describe('googleCalendarUrl', () => {
    it('제목·UTC 시각·장소·설명을 넣는다', () => {
        const url = new URL(
            googleCalendarUrl(meeting(), {
                now: NOW,
                origin: 'https://app.test'
            })!
        )
        expect(url.origin + url.pathname).toBe(
            'https://calendar.google.com/calendar/render'
        )
        expect(url.searchParams.get('action')).toBe('TEMPLATE')
        expect(url.searchParams.get('text')).toBe('밥약: 밥집')
        expect(url.searchParams.get('dates')).toBe(
            '20261213T030000Z/20261213T043000Z'
        )
        expect(url.searchParams.get('location')).toBe('밥집, 강남역')
        expect(url.searchParams.get('details')).toContain('함께: 민준, 서연')
    })

    it('시각을 못 읽으면 null', () => {
        expect(
            googleCalendarUrl(meeting({ time: '곧' }), { now: NOW })
        ).toBeNull()
    })
})
