import { describe, expect, it } from 'vitest'
import {
    formatRemaining,
    remainingMs,
    spokenRemaining,
    toStageTimer
} from './stageTimer'

describe('단계 마감 표시', () => {
    it('이 기기 시계가 서버보다 5분 빨라도 남은 시간은 서버 기준이다', () => {
        const serverNow = 1_000_000
        const deviceNow = serverNow + 5 * 60_000
        const t = toStageTimer(
            { stage: 'menu', deadlineAt: serverNow + 180_000, serverNow },
            'menu',
            deviceNow
        )!
        expect(remainingMs(t, deviceNow)).toBe(180_000)
        expect(remainingMs(t, deviceNow + 30_000)).toBe(150_000)
    })

    it('마감이 없으면 null, 지나면 0', () => {
        expect(toStageTimer({ deadlineAt: null }, 'menu')).toBeNull()
        const t = toStageTimer({ deadlineAt: 10, serverNow: 0 }, 'menu', 0)!
        expect(remainingMs(t, 50)).toBe(0)
    })

    it('분:초와 낭독 문구', () => {
        expect(formatRemaining(125_000)).toBe('2:05')
        expect(formatRemaining(400)).toBe('0:01')
        expect(spokenRemaining(125_000)).toBe('2분 5초')
        expect(spokenRemaining(60_000)).toBe('1분')
        expect(spokenRemaining(9_000)).toBe('9초')
    })
})
