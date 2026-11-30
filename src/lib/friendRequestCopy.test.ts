import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'

import {
    REVERSE_PENDING_NOTICE,
    friendErrorMessage,
    isReversePending,
    mutualFriendText,
    searchErrorMessage
} from './friendRequestCopy'

function apiError(status: number, code?: string) {
    const config = { headers: new AxiosHeaders() }
    return new AxiosError('x', 'ERR', config, null, {
        status,
        statusText: '',
        headers: {},
        config,
        data: code ? { code, message: '서버 문구입니다.' } : ''
    })
}

describe('friendErrorMessage', () => {
    it.each([
        ['FRIEND_ALREADY_FRIEND', '이미 친구예요.'],
        ['FRIEND_REQUEST_REVERSE_PENDING', REVERSE_PENDING_NOTICE],
        ['FRIEND_REQUEST_CLOSED', '이미 처리된 친구 요청이에요.'],
        ['FRIEND_REQUEST_NOT_FOUND', '이미 없어진 친구 요청이에요.'],
        ['FRIEND_MEMBER_NOT_FOUND', '찾을 수 없는 회원이에요.']
    ])('%s → 해요체 안내', (code, text) => {
        expect(friendErrorMessage(apiError(409, code), 'send')).toBe(text)
    })

    it('모든 code 문구는 해요체이고 서버 문장(합니다체)을 그대로 쓰지 않는다', () => {
        for (const code of [
            'FRIEND_REQUEST_INVALID_TARGET',
            'FRIEND_MEMBER_NOT_FOUND',
            'FRIEND_ALREADY_FRIEND',
            'FRIEND_REQUEST_REVERSE_PENDING',
            'FRIEND_REQUEST_COOLDOWN',
            'FRIEND_LIMIT',
            'FRIEND_REQUEST_TOO_MANY',
            'FRIEND_REQUEST_NOT_FOUND',
            'FRIEND_REQUEST_CLOSED'
        ]) {
            const text = friendErrorMessage(apiError(409, code), 'send')
            expect(text, code).not.toMatch(/니다\.?$/)
            expect(text, code).toMatch(/요\.$/)
        }
    })

    it('거절 쿨다운은 거절했다는 사실을 드러내지 않는다', () => {
        const text = friendErrorMessage(
            apiError(409, 'FRIEND_REQUEST_COOLDOWN'),
            'send'
        )
        expect(text).not.toContain('거절')
    })

    it('code 없는 404·409는 동작에 맞는 문구, 나머지는 동작별 기본 문구', () => {
        expect(friendErrorMessage(apiError(404), 'send')).toBe(
            '찾을 수 없는 회원이에요.'
        )
        expect(friendErrorMessage(apiError(404), 'accept')).toBe(
            '이미 없어진 친구 요청이에요.'
        )
        expect(friendErrorMessage(apiError(409), 'cancel')).toBe(
            '이미 처리된 친구 요청이에요.'
        )
        expect(friendErrorMessage(apiError(500), 'decline')).toBe(
            '친구 요청을 거절하지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
        expect(friendErrorMessage(new Error('net'), 'send')).toBe(
            '친구 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
    })

    it('isReversePending 은 code 로만 판단한다', () => {
        expect(
            isReversePending(apiError(409, 'FRIEND_REQUEST_REVERSE_PENDING'))
        ).toBe(true)
        expect(isReversePending(apiError(409, 'FRIEND_ALREADY_FRIEND'))).toBe(
            false
        )
    })
})

describe('searchErrorMessage·mutualFriendText', () => {
    it('400은 글자 수 안내', () => {
        expect(
            searchErrorMessage(apiError(400, 'MEMBER_SEARCH_QUERY_INVALID'))
        ).toBe('닉네임을 2~20자로 입력해 주세요.')
        expect(searchErrorMessage(apiError(500))).toBe('검색하지 못했어요.')
    })
    it('함께 아는 친구 0명은 표시하지 않는다', () => {
        expect(mutualFriendText(0)).toBe('')
        expect(mutualFriendText(3)).toBe('함께 아는 친구 3명')
    })
})

describe('검색 횟수 제한·글자 수', () => {
    it('429 는 잠시 뒤 다시 하라는 안내', () => {
        expect(
            searchErrorMessage(apiError(429, 'MEMBER_SEARCH_TOO_FAST'))
        ).toBe(
            '검색을 너무 자주 했어요. 잠시 후에, 하루 한도를 넘었다면 내일 다시 시도해 주세요.'
        )
        expect(searchErrorMessage(apiError(429))).toContain('너무 자주')
    })
    it('검색어 길이는 서버처럼 글자(코드 포인트)로 센다', async () => {
        const { isSearchableQuery } = await import('@/query/friendsQuery')
        expect(isSearchableQuery('😀')).toBe(false)
        expect(isSearchableQuery('😀😀')).toBe(true)
        expect(isSearchableQuery('가'.repeat(20))).toBe(true)
        expect(isSearchableQuery('😀'.repeat(20))).toBe(true)
        expect(isSearchableQuery('😀'.repeat(21))).toBe(false)
    })
})
