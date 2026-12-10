import { describe, expect, it } from 'vitest'
import { nameMatchesFirst } from './placeSearchOrder'

const p = (place_name: string, distance?: string) => ({ place_name, distance })
const names = (l: { place_name: string }[]) => l.map(r => r.place_name)

describe('nameMatchesFirst', () => {
    it('이름에 검색어가 든 곳을 앞으로, 각 묶음은 가까운 순', () => {
        const out = nameMatchesFirst(
            [
                p('스타벅스 역삼역점', '900'),
                p('강남역 2호선', '50'),
                p('역삼역 2호선', '800'),
                p('카페 A', '10')
            ],
            '역삼역'
        )
        expect(names(out)).toEqual([
            '역삼역 2호선',
            '스타벅스 역삼역점',
            '카페 A',
            '강남역 2호선'
        ])
    })
    it('띄어쓰기·대소문자는 무시', () => {
        const out = nameMatchesFirst([p('기타'), p('CGV 강남')], 'cgv강남')
        expect(out[0].place_name).toBe('CGV 강남')
    })
    it('거리가 없으면 뒤로, 같으면 원래 순서', () => {
        expect(
            names(nameMatchesFirst([p('가'), p('나', '5'), p('다')], ''))
        ).toEqual(['나', '가', '다'])
    })
})
