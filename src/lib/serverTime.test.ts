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
            '1월 2일 오후 1시 0분'
        )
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
