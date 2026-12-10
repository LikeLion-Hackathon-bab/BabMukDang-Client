import { describe, expect, it } from 'vitest'
import { nameMatchesFirst } from './placeSearchOrder'

const p = (place_name: string) => ({ place_name })

describe('nameMatchesFirst', () => {
    it('이름에 검색어가 든 곳을 앞으로, 각 묶음은 원래 순서 유지', () => {
        const out = nameMatchesFirst(
            [
                p('강남역 2호선'),
                p('카페 A'),
                p('역삼역 2호선'),
                p('스타벅스 역삼역점')
            ],
            '역삼역'
        )
        expect(out.map(r => r.place_name)).toEqual([
            '역삼역 2호선',
            '스타벅스 역삼역점',
            '강남역 2호선',
            '카페 A'
        ])
    })
    it('띄어쓰기·대소문자는 무시', () => {
        const out = nameMatchesFirst([p('기타'), p('CGV 강남')], 'cgv강남')
        expect(out[0].place_name).toBe('CGV 강남')
    })
    it('빈 검색어나 맞는 이름이 없으면 순서 그대로', () => {
        const list = [p('가'), p('나')]
        expect(nameMatchesFirst(list, ' ')).toEqual(list)
        expect(nameMatchesFirst(list, '다')).toEqual(list)
    })
})
