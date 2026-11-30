import { describe, expect, it } from 'vitest'
import { parseServerTime } from '@/lib/serverTime'
import {
    closedReason,
    deadlineText,
    effectiveStatus,
    remainingText
} from './invitationStatus'

// 지금 = 한국 시각 2026-11-29 12:00
const now = parseServerTime('2026-11-29T12:00:00')

describe('초대 응답 마감 표시(TimeToEat #344)', () => {
    it('마감이 지난 대기 초대는 화면에서도 만료로 본다', () => {
        expect(effectiveStatus('PENDING', '2026-11-29T11:59:59', now)).toBe(
            'EXPIRED'
        )
        expect(effectiveStatus('PENDING', '2026-11-29T12:00:00', now)).toBe(
            'EXPIRED'
        )
        expect(effectiveStatus('PENDING', '2026-11-29T12:00:01', now)).toBe(
            'PENDING'
        )
        // 결정된 초대는 마감과 상관없다
        expect(effectiveStatus('APPROVED', '2026-11-28T12:00:00', now)).toBe(
            'APPROVED'
        )
        expect(effectiveStatus('PENDING', undefined, now)).toBe('PENDING')
    })

    it('남은 시간은 시간·분·곧 마감으로', () => {
        expect(remainingText('2026-11-30T12:00:00', now)).toBe('24시간 남음')
        expect(remainingText('2026-11-29T13:59:00', now)).toBe('1시간 남음')
        expect(remainingText('2026-11-29T12:45:30', now)).toBe('45분 남음')
        expect(remainingText('2026-11-29T12:00:30', now)).toBe('곧 마감')
        expect(remainingText('2026-11-29T11:00:00', now)).toBe('기한 지남')
    })

    it('UTC 브라우저에서도 KST로 읽는다', () => {
        expect(
            remainingText(
                '2026-11-29T15:00:00',
                new Date('2026-11-29T03:00:00Z')
            )
        ).toBe('3시간 남음')
    })

    it('답할 수 없는 이유는 받은 사람과 보낸 사람이 다르게 본다', () => {
        expect(closedReason('CANCELLED', 'RECEIVED')).toBe(
            '보낸 친구가 취소한 초대장이에요.'
        )
        expect(closedReason('CANCELLED', 'SENT')).toBe('취소한 초대장이에요.')
        expect(closedReason('EXPIRED', 'RECEIVED')).toBe(
            '응답 기한이 지난 초대장이에요.'
        )
        expect(closedReason('APPROVED', 'SENT')).toBe(
            '친구가 수락한 초대장이에요.'
        )
        expect(closedReason('PENDING', 'RECEIVED')).toBe('')
    })

    it('마감 시각 문구', () => {
        expect(deadlineText('2026-11-30T13:05:00')).toBe(
            '11월 30일 오후 1:05까지'
        )
    })
})
