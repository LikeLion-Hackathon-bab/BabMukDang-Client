import { describe, expect, it } from 'vitest'
import { choseongOf, isPickableMenu, searchMenus } from './menuSearch'

const menus = [
    { id: '04017001', name: '된장찌개' },
    { id: '04011001', name: '김치찌개' },
    { id: '02011027', name: '자장면' },
    { id: '01014004', name: '일반비빔밥' },
    { id: '00000000', name: '식별불가' },
    { id: 'spoon', name: '숟가락' },
    { id: '15011018', name: 'test1' }
]

describe('menuSearch', () => {
    it('완성형 한글만 초성으로 바꾼다', () => {
        expect(choseongOf('된장찌개')).toBe('ㄷㅈㅉㄱ')
        expect(choseongOf('A1 김밥')).toBe('A1 ㄱㅂ')
    })

    it('이름이 검색어로 시작하는 것을 먼저 보인다', () => {
        expect(searchMenus(menus, '찌개').map(m => m.name)).toEqual([
            '된장찌개',
            '김치찌개'
        ])
        expect(searchMenus(menus, '비빔').map(m => m.name)).toEqual([
            '일반비빔밥'
        ])
        expect(searchMenus(menus, '김').map(m => m.name)).toEqual(['김치찌개'])
    })

    it('초성만 넣어도 찾는다', () => {
        expect(searchMenus(menus, 'ㅈㅈㅁ').map(m => m.name)).toEqual([
            '자장면'
        ])
        expect(searchMenus(menus, 'ㅉㄱ').map(m => m.name)).toEqual([
            '된장찌개',
            '김치찌개'
        ])
    })

    it('띄어쓰기와 앞뒤 공백은 무시한다', () => {
        expect(searchMenus(menus, ' 된장 찌개 ').map(m => m.name)).toEqual([
            '된장찌개'
        ])
    })

    it('빈 검색어, 음식이 아닌 코드는 빼고 개수를 자른다', () => {
        expect(searchMenus(menus, '')).toEqual([])
        expect(searchMenus(menus, '   ')).toEqual([])
        expect(searchMenus(menus, '식별')).toEqual([])
        expect(searchMenus(menus, '숟가락')).toEqual([])
        expect(searchMenus(menus, 'test')).toEqual([])
        expect(searchMenus(menus, 'ㅉ', 1)).toHaveLength(1)
        expect(isPickableMenu('04017001')).toBe(true)
        expect(isPickableMenu('00000001')).toBe(false)
    })
})
