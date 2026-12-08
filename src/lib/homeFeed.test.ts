import { describe, expect, it } from 'vitest'
import type {
    ArticleSummaryResponse,
    PageArticleSummaryResponse
} from '@/apis/dto'
import { findInHomeFeed, mergeHomePages, nextHomePage } from './homeFeed'

const post = (articleId: number, taggedMemberIds: number[] = []) =>
    ({ articleId, taggedMemberIds }) as ArticleSummaryResponse
const page = (number: number, ids: number[], last = false) =>
    ({
        number,
        last,
        content: ids.map(id => post(id))
    }) as PageArticleSummaryResponse

describe('홈 피드 이어 불러오기', () => {
    it('마지막 쪽이 아니면 다음 쪽 번호, 마지막이면 없음', () => {
        expect(nextHomePage(page(0, [3, 2, 1]))).toBe(1)
        expect(nextHomePage(page(1, [0], true))).toBeUndefined()
    })

    it('쪽을 순서대로 잇는다', () => {
        const merged = mergeHomePages([
            page(0, [14, 13, 12]),
            page(1, [11, 10], true)
        ])
        expect(merged.map(p => p.articleId)).toEqual([14, 13, 12, 11, 10])
    })

    it('쪽 사이에 새 글이 올라와 다시 온 글은 한 번만 남긴다', () => {
        // 0쪽을 받은 뒤 새 글 15가 올라오면 1쪽은 한 칸 밀려 12부터 온다
        const merged = mergeHomePages([
            page(0, [14, 13, 12]),
            page(1, [12, 11, 10], true)
        ])
        expect(merged.map(p => p.articleId)).toEqual([14, 13, 12, 11, 10])
    })

    it('불러온 것이 없으면 빈 목록', () => {
        expect(mergeHomePages(undefined)).toEqual([])
        expect(mergeHomePages([])).toEqual([])
    })

    it('모든 쪽에서 글을 찾는다', () => {
        const data = {
            pages: [
                page(0, [14, 13]),
                { ...page(1, [], true), content: [post(12, [7, 8])] }
            ]
        }
        expect(findInHomeFeed(data, 12)?.taggedMemberIds).toEqual([7, 8])
        expect(findInHomeFeed(data, 99)).toBeUndefined()
        expect(findInHomeFeed(undefined, 12)).toBeUndefined()
    })
})
