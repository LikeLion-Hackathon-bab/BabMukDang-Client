import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    isFoodCategory,
    loadMenuCategories,
    resetMenuCategoriesCache
} from './menuCategories'

const sample = [
    {
        id: '1',
        name: '김치찌개',
        aspectRatio: 1,
        placeholder: { blurhash: '', thumbhashDataURL: '' },
        images: { src: '/a.jpg', avifSrcset: '/a.avif 1x' }
    }
]

const response = (body: unknown, ok = true, status = 200) =>
    ({ ok, status, json: async () => body }) as Response

afterEach(() => {
    resetMenuCategoriesCache()
    vi.unstubAllGlobals()
})

describe('loadMenuCategories', () => {
    it('여러 번 불러도 한 번만 받는다', async () => {
        const fetchMock = vi.fn(async () => response(sample))
        vi.stubGlobal('fetch', fetchMock)
        const [a, b] = await Promise.all([
            loadMenuCategories('/c.json'),
            loadMenuCategories('/c.json')
        ])
        expect(await loadMenuCategories('/c.json')).toEqual(sample)
        expect(a).toBe(b)
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('404면 실패하고, 다음 호출에서 다시 받는다', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(response(null, false, 404))
            .mockResolvedValueOnce(response(sample))
        vi.stubGlobal('fetch', fetchMock)
        await expect(loadMenuCategories('/c.json')).rejects.toThrow('404')
        expect(await loadMenuCategories('/c.json')).toEqual(sample)
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('배열이 아니면 실패로 본다', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => response({ message: 'oops' }))
        )
        await expect(loadMenuCategories('/c.json')).rejects.toThrow()
    })

    it('네트워크 오류도 다음 호출에서 다시 받는다', async () => {
        const fetchMock = vi
            .fn()
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce(response(sample))
        vi.stubGlobal('fetch', fetchMock)
        await expect(loadMenuCategories('/c.json')).rejects.toThrow()
        expect(await loadMenuCategories('/c.json')).toEqual(sample)
    })
})

describe('isFoodCategory', () => {
    const c = (id: string, name: string) => ({ id, name })
    it('음식이 아닌 코드와 이름은 뺀다', () => {
        for (const id of [
            '00000000',
            '00000001',
            '00000002',
            '15011018',
            '15011019',
            'spoon'
        ])
            expect(isFoodCategory(c(id, '김치찌개'))).toBe(false)
        for (const name of ['blank', 'Test', '식별 불가', '숟가락', '  '])
            expect(isFoodCategory(c('1', name))).toBe(false)
    })
    it('이름이 숫자뿐이면(라벨 대신 코드) 뺀다', () => {
        expect(isFoodCategory(c('01012005', '01012005'))).toBe(false)
        expect(isFoodCategory(c('01012006', ' 0101 2006 '))).toBe(false)
        expect(isFoodCategory(c('11011003', '7첩반상'))).toBe(true)
    })
    it('보통 메뉴는 남긴다', () => {
        expect(isFoodCategory(c('11011001', '김치찌개'))).toBe(true)
    })
})
