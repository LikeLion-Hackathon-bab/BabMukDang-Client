import { describe, expect, it } from 'vitest'
import { weekRewardBox } from './challengeReward'

describe('weekRewardBox', () => {
    it('아직 달성 전이면 박스를 숨긴다', () => {
        expect(
            weekRewardBox(
                { weekRewardAvailable: false, weekRewardClaimed: false },
                false
            )
        ).toEqual({ show: false, claimed: false })
    })
    it('받을 수 있으면 쿠폰 받기', () => {
        expect(
            weekRewardBox(
                { weekRewardAvailable: true, weekRewardClaimed: false },
                false
            )
        ).toEqual({ show: true, claimed: false })
    })
    it('새로고침 뒤 서버가 받았다고 알려 주면 쿠폰 보관함 보기', () => {
        expect(
            weekRewardBox(
                { weekRewardAvailable: false, weekRewardClaimed: true },
                false
            )
        ).toEqual({ show: true, claimed: true })
    })
    it('방금 받아서 다시 불러오기 전이어도 쿠폰 보관함 보기', () => {
        expect(
            weekRewardBox(
                { weekRewardAvailable: false, weekRewardClaimed: false },
                true
            )
        ).toEqual({ show: true, claimed: true })
    })
    it('예전 서버처럼 필드가 없고 불러오는 중이면 숨긴다', () => {
        expect(weekRewardBox({ weekRewardAvailable: false }, false)).toEqual({
            show: false,
            claimed: false
        })
        expect(weekRewardBox(undefined, false)).toEqual({
            show: false,
            claimed: false
        })
    })
})
