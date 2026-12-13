import { describe, expect, it } from 'vitest'
import {
    choseongOf,
    isPickableMenu,
    searchMenus,
    hasExactMenu,
    mergeSameDish,
    SAME_DISH_CANONICAL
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

describe('같은 음식 하나로 보이기', () => {
    const list = [
        { id: '02011012', name: '메밀국수', aliases: ['소바'] },
        { id: '96010013', name: '냉모밀', aliases: ['판모밀', '냉소바'] },
        { id: '04013024', name: '뼈해장국' },
        { id: '04012004', name: '뼈다귀해장국' },
        { id: '04013003', name: '감자탕' },
        { id: '05012003', name: '돼지고기수육', aliases: ['수육'] },
        { id: '94010009', name: '보쌈' },
        { id: '04016001', name: '소머리국밥' },
        { id: '04016099', name: '소머리국밥' }
    ]

    it('숨긴 이름으로 찾으면 대표 메뉴가 한 번만 나온다', () => {
        expect(searchMenus(list, '냉모밀').map(m => m.id)).toEqual(['02011012'])
        expect(searchMenus(list, '판모밀').map(m => m.id)).toEqual(['02011012'])
        expect(searchMenus(list, '모밀').map(m => m.id)).toEqual(['02011012'])
        expect(searchMenus(list, '뼈다귀').map(m => m.id)).toEqual(['04013024'])
    })

    it('목록에는 대표만 남고 감자탕·보쌈·수육은 따로 남는다', () => {
        expect(mergeSameDish(list).map(m => m.name)).toEqual([
            '메밀국수',
            '뼈해장국',
            '감자탕',
            '돼지고기수육',
            '보쌈',
            '소머리국밥'
        ])
    })

    it('대표가 목록에 없으면 숨기지 않는다', () => {
        expect(
            mergeSameDish([{ id: '96010013', name: '냉모밀' }]).map(m => m.id)
        ).toEqual(['96010013'])
    })

    it('실제 목록(withExtras)에서도 냉모밀은 메밀국수로 나온다', () => {
        const items = withExtras([
            { id: '02011012', name: '메밀국수' } as never
        ])
        const found = searchMenus(items, '냉모밀')
        expect(found.map(m => m.name)).toEqual(['메밀국수'])
        expect(hasExactMenu(mergeSameDish(items), '냉모밀')).toBe(true)
    })

    it('대표 코드는 모두 숨길 코드와 다르다', () => {
        for (const to of Object.values(SAME_DISH_CANONICAL))
            expect(SAME_DISH_CANONICAL[to]).toBeUndefined()
    })
})
