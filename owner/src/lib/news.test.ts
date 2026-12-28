import { describe, expect, it } from 'vitest'
import type { NewsView } from '@owner/apis/owner'
import {
    countsTowardLimit,
    endOfDayAfter,
    formatPeriod,
    groupNews,
    hasLink,
    inputToServer,
    newsGroup,
    toKstInput,
    validateNewsForm,
    type NewsForm
} from './news'

// 2026-12-13 12:00 KST
const NOW = new Date('2026-12-13T03:00:00Z')

const form = (over: Partial<NewsForm> = {}): NewsForm => ({
    kind: 'MEAL_NEWS',
    title: '오늘의 메뉴',
    body: '김치찌개 정식',
    imageUrl: null,
    startAt: '',
    endAt: '2026-12-20T23:59',
    ...over
})

const news = (over: Partial<NewsView> = {}): NewsView => ({
    id: 1,
    kind: 'DISCOUNT_NEWS',
    title: '할인',
    body: '내용',
    imageUrl: null,
    startAt: '2026-12-13T11:00:00',
    endAt: '2026-12-20T23:59:00',
    status: 'POSTED',
    hiddenReason: null,
    version: 0,
    live: true,
    createdAt: '2026-12-13T10:00:00',
    updatedAt: '2026-12-13T10:00:00',
    ...over
})

describe('한국 시각', () => {
    it('입력 칸 값은 기기 시간대와 상관없이 한국 시각이다', () => {
        expect(toKstInput(NOW)).toBe('2026-12-13T12:00')
        expect(toKstInput(new Date('2026-12-13T15:30:00Z'))).toBe(
            '2026-12-14T00:30'
        )
    })
    it('서버 값으로 바꾼다', () => {
        expect(inputToServer('2026-12-14T11:00')).toBe('2026-12-14T11:00:00')
        expect(inputToServer('')).toBeNull()
    })
    it('n일 뒤 23:59', () => {
        expect(endOfDayAfter(0, NOW)).toBe('2026-12-13T23:59')
        expect(endOfDayAfter(7, NOW)).toBe('2026-12-20T23:59')
    })
    it('카드 기간 글', () => {
        expect(formatPeriod('2026-12-13T11:00:00', '2026-12-20T23:59:00')).toBe(
            '12월 13일 ~ 12월 20일'
        )
        expect(formatPeriod(null, '2027-01-02T23:59:00', NOW)).toBe(
            '12월 13일 ~ 1월 2일'
        )
    })
})

describe('소식 입력 검사(서버와 같은 규칙)', () => {
    it('맞는 입력은 통과', () => {
        expect(validateNewsForm(form(), NOW)).toEqual({})
    })
    it('종류·제목·내용', () => {
        const e = validateNewsForm(
            form({ kind: '', title: '가', body: ' ' }),
            NOW
        )
        expect(e.kind).toBeTruthy()
        expect(e.title).toContain('2~60자')
        expect(e.body).toContain('1~1000자')
        expect(
            validateNewsForm(form({ title: 'a'.repeat(61) }), NOW).title
        ).toBeTruthy()
        expect(
            validateNewsForm(form({ body: 'a'.repeat(1001) }), NOW).body
        ).toBeTruthy()
    })
    it('인터넷 주소는 막는다', () => {
        expect(hasLink('www.가게.com 방문')).toBe(true)
        expect(hasLink('http://a.b')).toBe(true)
        expect(hasLink('가게.kr 로 오세요')).toBe(true)
        expect(hasLink('평일 11:30~14:00, 1.5인분')).toBe(false)
        expect(
            validateNewsForm(form({ body: '주문은 abc.com' }), NOW).body
        ).toContain('인터넷 주소')
    })
    it('기간: 끝은 필수, 지금·시작보다 뒤, 최대 60일, 시작은 60일 안', () => {
        expect(validateNewsForm(form({ endAt: '' }), NOW).endAt).toBeTruthy()
        expect(
            validateNewsForm(form({ endAt: '2026-12-13T11:00' }), NOW).endAt
        ).toContain('지금보다')
        expect(
            validateNewsForm(
                form({
                    startAt: '2026-12-15T10:00',
                    endAt: '2026-12-14T10:00'
                }),
                NOW
            ).endAt
        ).toContain('시작보다')
        expect(
            validateNewsForm(form({ endAt: '2027-02-12T13:00' }), NOW).endAt
        ).toContain('60일')
        expect(
            validateNewsForm(form({ endAt: '2027-02-11T11:00' }), NOW).endAt
        ).toBeUndefined()
        expect(
            validateNewsForm(
                form({
                    startAt: '2027-02-12T13:00',
                    endAt: '2027-02-13T13:00'
                }),
                NOW
            ).startAt
        ).toContain('60일')
    })
})

describe('내 소식 묶기', () => {
    it('게시 중·예정·끝남·내림', () => {
        expect(newsGroup(news(), NOW)).toBe('live')
        expect(
            newsGroup(
                news({ live: false, startAt: '2026-12-14T00:00:00' }),
                NOW
            )
        ).toBe('scheduled')
        expect(
            newsGroup(news({ live: false, endAt: '2026-12-12T00:00:00' }), NOW)
        ).toBe('ended')
        expect(newsGroup(news({ status: 'HIDDEN', live: false }), NOW)).toBe(
            'hidden'
        )
    })
    it('한도는 게시 중과 예정만 센다', () => {
        const list = [
            news({ id: 1 }),
            news({ id: 2, live: false, startAt: '2026-12-14T00:00:00' }),
            news({ id: 3, live: false, endAt: '2026-12-12T00:00:00' }),
            news({ id: 4, status: 'HIDDEN', live: false })
        ]
        expect(countsTowardLimit(list, NOW)).toBe(2)
        const g = groupNews(list, NOW)
        expect([
            g.live.length,
            g.scheduled.length,
            g.ended.length,
            g.hidden.length
        ]).toEqual([1, 1, 1, 1])
    })
})
