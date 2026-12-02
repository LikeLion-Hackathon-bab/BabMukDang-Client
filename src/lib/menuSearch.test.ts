import { describe, expect, it } from 'vitest'
import {
    choseongOf,
    isPickableMenu,
    searchMenus,
    hasExactMenu
} from './menuSearch'
import { EXTRA_MENUS, withExtras } from './menuExtras'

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

describe('다른 이름과 그대로 기록하기(#454)', () => {
    const items = [
        { id: '02011027', name: '자장면', aliases: ['짜장면'] },
        { id: '91010001', name: '와플', aliases: ['waffle'] },
        { id: '91010002', name: '크로플', aliases: [] }
    ]

    it('다른 이름으로도 찾고, 이름에 걸린 것보다 뒤에 둔다', () => {
        expect(searchMenus(items, '짜장면').map(m => m.id)).toEqual([
            '02011027'
        ])
        expect(searchMenus(items, 'WAFFLE').map(m => m.id)).toEqual([
            '91010001'
        ])
        expect(searchMenus(items, '와플').map(m => m.id)).toEqual(['91010001'])
    })

    it('이름이나 다른 이름이 같은 메뉴가 없을 때만 그대로 기록하기를 보인다', () => {
        expect(hasExactMenu(items, '와 플')).toBe(true)
        expect(hasExactMenu(items, '짜장면')).toBe(true)
        expect(hasExactMenu(items, '시나몬 와플')).toBe(false)
    })
})

describe('일식·양식 메뉴(실제 목록)', () => {
    const items = withExtras([])

    it('새 메뉴를 이름과 다른 이름으로 찾는다', () => {
        expect(searchMenus(items, '까르보나라')[0].id).toBe('93010014')
        expect(searchMenus(items, '규가츠')[0].id).toBe('96010011')
        expect(searchMenus(items, '카츠동')[0].id).toBe('96010003')
        expect(searchMenus(items, '화덕피자')[0].id).toBe('93010023')
    })

    it('함박스테이크는 햄버거스테이크의 다른 이름이다', () => {
        const list = withExtras([
            {
                id: '06012010',
                name: '햄버거스테이크',
                aspectRatio: 1,
                placeholder: { blurhash: '', thumbhashDataURL: '' },
                images: { src: '', avifSrcset: '' }
            }
        ])
        expect(searchMenus(list, '함박스테이크')[0].id).toBe('06012010')
    })

    it('같은 코드가 두 번 들어가지 않는다', () => {
        const ids = EXTRA_MENUS.map(m => m.id)
        expect(new Set(ids).size).toBe(ids.length)
    })
})
