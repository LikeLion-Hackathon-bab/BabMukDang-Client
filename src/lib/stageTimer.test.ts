import { describe, expect, it } from 'vitest'
import {
    recoordinateTargets,
    formatRemaining,
    remainingMs,
    spokenRemaining,
    toStageTimer,
    myExtendsLeft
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

    it('연장 남은 횟수: 새 Socket 은 보낸 값, 옛 Socket 은 extended 로 짐작', () => {
        const fresh = toStageTimer(
            { deadlineAt: 10, extendsLeft: 2, extendMax: 3, extendMs: 30_000 },
            'menu'
        )!
        expect([fresh.extendsLeft, fresh.extendMax, fresh.extendMs]).toEqual([
            2, 3, 30_000
        ])
        expect(toStageTimer({ deadlineAt: 10 }, 'menu')!.extendsLeft).toBe(1)
        expect(
            toStageTimer({ deadlineAt: 10, extended: true }, 'menu')!
                .extendsLeft
        ).toBe(0)
    })

    it('내 남은 연장은 방 남은 횟수와 내 한도 중 작은 값', () => {
        const t = toStageTimer(
            {
                deadlineAt: 10,
                extendsLeft: 2,
                extendMax: 3,
                extendPerUser: 2,
                extendedByUser: { a: 1 }
            },
            'menu'
        )!
        expect(myExtendsLeft(t, 'a')).toBe(1)
        expect(myExtendsLeft(t, 'b')).toBe(2)
        expect(myExtendsLeft({ ...t, extendedByUser: { a: 2 } }, 'a')).toBe(0)
        // 옛 Socket: 한 사람 한도를 모르면 방 남은 횟수
        expect(
            myExtendsLeft(toStageTimer({ deadlineAt: 10 }, 'menu')!, 'a')
        ).toBe(1)
    })

    it('분:초와 낭독 문구', () => {
        expect(formatRemaining(125_000)).toBe('2:05')
        expect(formatRemaining(400)).toBe('0:01')
        expect(spokenRemaining(125_000)).toBe('2분 5초')
        expect(spokenRemaining(60_000)).toBe('1분')
        expect(spokenRemaining(9_000)).toBe('9초')
    })
})

describe('재조율로 돌아갈 단계', () => {
    it('공고방 식당 단계에서는 장소·못 먹는 메뉴·메뉴', () => {
        expect(
            recoordinateTargets('announcement', 'restaurant').map(t => t.stage)
        ).toEqual(['location-vote', 'exclude-menu', 'menu'])
    })
    it('초대방 시간 단계에서는 날짜만, 공고방 장소 투표 단계에서는 없음', () => {
        expect(recoordinateTargets('invitation', 'time')).toEqual([
            { stage: 'date', label: '날짜·시간 다시 고르기' }
        ])
        expect(recoordinateTargets('announcement', 'location-vote')).toEqual([])
        expect(recoordinateTargets('announcement', 'finish')).toEqual([])
    })
})
