import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { canChangePhotoAndMeal, editErrorCopy } from './articleEdit'

const apiError = (status: number, code: string) =>
    new AxiosError('x', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code, message: 'server' }
    })

describe('사진·끼니 바꾸기 기간', () => {
    const now = Date.parse('2026-11-30T12:00:00+09:00')
    it('올린 뒤 24시간까지는 된다', () => {
        expect(canChangePhotoAndMeal('2026-11-29T12:00:00+09:00', now)).toBe(
            true
        )
        expect(canChangePhotoAndMeal('2026-11-30T08:00:00+09:00', now)).toBe(
            true
        )
    })
    it('24시간이 넘으면 안 된다', () => {
        expect(canChangePhotoAndMeal('2026-11-29T11:59:00+09:00', now)).toBe(
            false
        )
    })
    it('서버 형식(오프셋 없는 KST)도 KST 로 읽는다', () => {
        // 2026-11-29 11:59 KST 는 24시간 1분 전, 12:30 KST 는 23시간 30분 전
        expect(canChangePhotoAndMeal('2026-11-29T11:59:00', now)).toBe(false)
        expect(canChangePhotoAndMeal('2026-11-29T12:30:00.123456', now)).toBe(
            true
        )
    })
    it('시각을 읽지 못하면 막는다', () => {
        expect(canChangePhotoAndMeal('없음', now)).toBe(false)
    })
})

describe('고치기 오류 문구', () => {
    it('서버 코드마다 쉬운 문구를 보인다', () => {
        expect(editErrorCopy(apiError(409, 'ARTICLE_EDIT_CONFLICT'))).toMatch(
            '다른 기기에서 먼저 고쳤어요'
        )
        expect(
            editErrorCopy(apiError(400, 'ARTICLE_EDIT_WINDOW_CLOSED'))
        ).toMatch('24시간')
        expect(editErrorCopy(apiError(409, 'TAG_REFUSED'))).toMatch(
            '다시 태그할 수 없어요'
        )
        expect(editErrorCopy(apiError(403, 'NOT_OWNED_IMAGE'))).toMatch(
            '사진을 다시 골라 주세요'
        )
        expect(editErrorCopy(apiError(403, 'NO_PERMISSION'))).toBe(
            '내가 올린 글만 고칠 수 있어요.'
        )
        expect(editErrorCopy(apiError(404, 'ARTICLE_HIDDEN'))).toBe(
            '운영정책에 따라 숨겨진 글이라 고칠 수 없어요.'
        )
        expect(editErrorCopy(apiError(404, 'ARTICLE_NOT_FOUND'))).toBe(
            '글을 찾을 수 없어요. 삭제됐을 수 있어요.'
        )
        expect(editErrorCopy(apiError(500, 'X'))).toBe(
            '고친 내용을 저장하지 못했어요. 다시 시도해 주세요.'
        )
    })
    it('사진 올리기 단계 안내는 그대로 보인다', () => {
        expect(editErrorCopy(new Error('사진이 너무 커요.'))).toBe(
            '사진이 너무 커요.'
        )
    })
})
