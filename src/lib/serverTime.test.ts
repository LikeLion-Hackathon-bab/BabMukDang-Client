import { describe, expect, it } from 'vitest'
import {
    formatServerMeetingTime,
    kstParts,
    parseServerTime
} from './serverTime'
import { formatNotificationTime } from '@/components/features/notification/notificationTime'

// TZ=UTC 와 TZ=Asia/Seoul, TZ=America/Los_Angeles 에서 같은 결과여야 한다(계약 time-format.md).
describe('serverTime', () => {
    it('오프셋 없는 값은 KST로 읽는다', () => {
        expect(
            parseServerTime('2026-11-28T17:09:56.265435').toISOString()
        ).toBe('2026-11-28T08:09:56.265Z')
        expect(parseServerTime('2027-01-02T13:00').toISOString()).toBe(
            '2027-01-02T04:00:00.000Z'
        )
        expect(parseServerTime('2026-11-28').toISOString()).toBe(
            '2026-11-27T15:00:00.000Z'
        )
    })
    it('오프셋이 있으면 그 오프셋을 따른다', () => {
        expect(parseServerTime('2027-01-02T13:00:00+09:00').toISOString()).toBe(
            '2027-01-02T04:00:00.000Z'
        )
        expect(parseServerTime('2027-01-02T04:00:00Z').toISOString()).toBe(
            '2027-01-02T04:00:00.000Z'
        )
    })
    it('표시는 한국 시각', () => {
        expect(kstParts(new Date('2027-01-01T15:30:00Z'))).toEqual({
            year: 2027,
            month: 1,
            day: 2,
            hour: 0,
            minute: 30
        })
        expect(formatServerMeetingTime('2027-01-02T13:00')).toBe(
            '1월 2일 오후 1:00'
        )
    })
    it('밥 약속 시각은 시안처럼 오전/오후 h:mm', () => {
        expect(formatServerMeetingTime('2025-08-08T22:30')).toBe(
            '8월 8일 오후 10:30'
        )
        expect(formatServerMeetingTime('2027-01-02T00:05')).toBe(
            '1월 2일 오전 12:05'
        )
        expect(formatServerMeetingTime('2027-01-02T12:00')).toBe(
            '1월 2일 오후 12:00'
        )
        expect(formatServerMeetingTime('2027-01-02T09:07')).toBe(
            '1월 2일 오전 9:07'
        )
        expect(formatServerMeetingTime('2027-01-02T04:00:00Z')).toBe(
            '1월 2일 오후 1:00'
        )
        expect(formatServerMeetingTime('알 수 없음')).toBe('알 수 없음')
    })
    it('방금 쓴 알림은 -9시간이 아니라 방금 전', () => {
        const now = new Date('2026-11-28T08:10:30Z')
        expect(formatNotificationTime('2026-11-28T17:10:00', now)).toBe(
            '방금 전'
        )
        expect(formatNotificationTime('2026-11-28T14:10:00', now)).toBe(
            '3시간 전'
        )
        expect(formatNotificationTime('2026-11-25T23:30:00', now)).toBe(
            '11월 25일'
        )
    })
})

describe('announcementTimeLeft (N1, post-status.md)', async () => {
    const { announcementTimeLeft } = await import(
        '@/components/features/matching/announcement/announcementTime'
    )
    const now = new Date('2026-11-28T06:00:00Z').getTime() // KST 15:00
    it('expiredAt이 있으면 그 값', () => {
        expect(
            announcementTimeLeft(
                {
                    createdAt: '2026-11-28T10:00:00',
                    expiredAt: '2026-11-28T16:30:00'
                },
                now
            )
        ).toBe(90 * 60000)
    })
    it('없으면 createdAt+2h(KST)', () => {
        expect(
            announcementTimeLeft({ createdAt: '2026-11-28T14:00:00' }, now)
        ).toBe(60 * 60000)
    })
})

describe('announcementClosedLabel (N8, TimeToEat#130)', async () => {
    const { announcementClosedLabel, formatAnnouncementTimeLeft } =
        await import(
            '@/components/features/matching/announcement/announcementTime'
        )
    const now = parseServerTime('2026-11-28T16:00:00').getTime()
    it('expiredAt이 지난 CLOSED는 기간 만료', () => {
        expect(
            announcementClosedLabel(
                {
                    createdAt: '2026-11-28T13:00:00',
                    expiredAt: '2026-11-28T15:00:00',
                    status: 'CLOSED'
                },
                now
            )
        ).toBe('기간 만료')
    })
    it('시간이 남은 CLOSED는 마감, OPEN은 null', () => {
        const post = {
            createdAt: '2026-11-28T15:00:00',
            expiredAt: '2026-11-28T17:00:00'
        }
        expect(
            announcementClosedLabel({ ...post, status: 'CLOSED' }, now)
        ).toBe('마감')
        expect(
            announcementClosedLabel({ ...post, status: 'OPEN' }, now)
        ).toBeNull()
        expect(announcementClosedLabel(post, now)).toBeNull()
        expect(formatAnnouncementTimeLeft(post, now)).toBe('1시간 후 종료')
    })
    it('status가 없어도 기간이 지났으면 기간 만료', () => {
        expect(
            formatAnnouncementTimeLeft(
                { createdAt: '2026-11-28T13:00:00' },
                now
            )
        ).toBe('기간 만료')
    })
})

describe('formatAnnouncementTimeLeft 단위(피그마 1356:6026 "30분 후 종료")', async () => {
    const { formatAnnouncementTimeLeft } = await import(
        '@/components/features/matching/announcement/announcementTime'
    )
    const now = parseServerTime('2026-11-28T16:00:00').getTime()
    const left = (expiredAt: string) =>
        formatAnnouncementTimeLeft(
            { createdAt: '2026-11-28T15:00:00', expiredAt },
            now
        )
    it('1시간 미만은 분만', () => {
        expect(left('2026-11-28T16:30:00')).toBe('30분 후 종료')
        expect(left('2026-11-28T16:00:20')).toBe('1분 후 종료')
    })
    it('시간과 분, 딱 맞으면 시간만', () => {
        expect(left('2026-11-28T17:30:00')).toBe('1시간 30분 후 종료')
        expect(left('2026-11-28T18:00:00')).toBe('2시간 후 종료')
    })
    it('하루를 넘으면 일 단위(예전에는 "47시간"처럼 보였다)', () => {
        expect(left('2026-11-30T15:00:00')).toBe('1일 23시간 후 종료')
        expect(left('2026-11-29T16:00:00')).toBe('1일 후 종료')
    })
    it('expiredAt이 없으면 createdAt+2시간', () => {
        expect(
            formatAnnouncementTimeLeft(
                { createdAt: '2026-11-28T15:30:00' },
                now
            )
        ).toBe('1시간 30분 후 종료')
    })
})
