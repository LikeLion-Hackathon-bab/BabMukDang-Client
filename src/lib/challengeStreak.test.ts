import { describe, expect, it } from 'vitest'
import { challengeStatusLine, challengeStreak } from './challengeStreak'

const T = true
const F = false

describe('challengeStreak (E-16)', () => {
    it('오늘까지 이어진 날만 센다. 사이에 빠진 날 앞은 세지 않는다', () => {
        expect(challengeStreak([T, F, T, T, T, T, T])).toEqual({
            streak: 5,
            postedToday: true
        })
    })
    it('오늘 아직 안 올렸으면 어제까지 이어진 일수가 살아 있다', () => {
        expect(challengeStreak([F, F, T, T, T, T, F])).toEqual({
            streak: 4,
            postedToday: false
        })
    })
    it('어제 빠졌으면 0일, 7일 다 채우면 7일', () => {
        expect(challengeStreak([T, T, T, T, T, F, F]).streak).toBe(0)
        expect(challengeStreak([T, T, T, T, T, T, T]).streak).toBe(7)
        expect(challengeStreak(undefined)).toEqual({
            streak: 0,
            postedToday: false
        })
    })
    it('상태 줄은 다음에 할 일을 알려 준다', () => {
        expect(
            challengeStatusLine({ streak: 0, postedToday: false }, false)
        ).toBe('오늘 인증하면 1일째부터 시작해요.')
        expect(
            challengeStatusLine({ streak: 3, postedToday: false }, false)
        ).toBe('어제까지 연속 3일째예요. 오늘 인증하면 4일째가 돼요.')
        expect(
            challengeStatusLine({ streak: 3, postedToday: true }, false)
        ).toBe('연속 3일째 인증했어요. 내일도 이어 가요.')
        expect(
            challengeStatusLine({ streak: 7, postedToday: true }, true)
        ).toMatch(/7일이 지나면 다시/)
    })
})
