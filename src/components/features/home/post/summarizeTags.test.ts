import { describe, expect, it } from 'vitest'
import { summarizeTags } from '@/constants/post'

describe('summarizeTags', () => {
    it('두 명까지는 이름 그대로', () => {
        expect(summarizeTags(['가은', '대규'])).toEqual(['가은', '대규'])
        expect(summarizeTags([])).toEqual([])
    })
    it('셋 이상은 둘째 칩에 외 N인', () => {
        expect(summarizeTags(['가은', '대규', '성휘', '최강'])).toEqual([
            '가은',
            '대규 외 2인'
        ])
    })
    it('이름을 못 받은 사람도 인원에 센다', () => {
        expect(summarizeTags(['가은', '대규'], 5)).toEqual([
            '가은',
            '대규 외 3인'
        ])
        expect(summarizeTags(['가은'], 3)).toEqual(['가은 외 2인'])
        expect(summarizeTags(['가은'], 2)).toEqual(['가은 외 1인'])
    })
})
