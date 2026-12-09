import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { NotificationItem } from '@/apis/notification'
import { appealPath, isMyHiddenArticle } from './hiddenArticle'

const httpError = (status: number, code?: string) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code, message: 'x' }
    })

const noti = (type: string, url: string): NotificationItem => ({
    id: 1,
    category: 'ALARM',
    type,
    title: '',
    body: '',
    url,
    imageUrl: null,
    period: null,
    read: true,
    createdAt: '2026-12-01T10:00:00'
})

describe('isMyHiddenArticle (C-UX2)', () => {
    it('서버가 ARTICLE_HIDDEN 코드를 주면 내 숨긴 글로 본다', () => {
        expect(isMyHiddenArticle(httpError(404, 'ARTICLE_HIDDEN'), 5, [])).toBe(
            true
        )
    })
    it('코드가 없어도 이 글의 숨김 알림을 받았으면 내 숨긴 글로 본다', () => {
        const alarms = [noti('CONTENT_HIDDEN', appealPath(5))]
        expect(
            isMyHiddenArticle(httpError(404, 'ARTICLE_NOT_FOUND'), 5, alarms)
        ).toBe(true)
    })
    it('다른 글의 숨김 알림이나 댓글 숨김 알림은 세지 않는다', () => {
        const alarms = [
            noti('CONTENT_HIDDEN', appealPath(6)),
            noti('CONTENT_HIDDEN', '/settings/inquiries/new?appeal=comment-5'),
            noti('POST_LIKED', appealPath(5))
        ]
        expect(
            isMyHiddenArticle(httpError(404, 'ARTICLE_NOT_FOUND'), 5, alarms)
        ).toBe(false)
    })
    it('404 가 아니면(네트워크·서버 오류) 숨김으로 보지 않는다', () => {
        const alarms = [noti('CONTENT_HIDDEN', appealPath(5))]
        expect(isMyHiddenArticle(httpError(500), 5, alarms)).toBe(false)
        expect(isMyHiddenArticle(null, 5, alarms)).toBe(false)
    })
    it('알림을 아직 불러오지 않았어도(다른 기기·바로 들어옴) 서버 코드만으로 안다(C-UX2b)', () => {
        expect(
            isMyHiddenArticle(httpError(404, 'ARTICLE_HIDDEN'), 5, undefined)
        ).toBe(true)
    })
    it('옛 서버이고 알림도 없으면 없는 글로 본다(C-UX2b)', () => {
        expect(
            isMyHiddenArticle(httpError(404, 'ARTICLE_NOT_FOUND'), 5, undefined)
        ).toBe(false)
    })
})
