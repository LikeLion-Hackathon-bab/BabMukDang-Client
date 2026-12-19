import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { ownerErrorCode, ownerErrorMessage } from './ownerErrors'
import { ownerKakaoLoginUrl } from './login'

const http = (status: number, code?: string) =>
    new AxiosError(
        'x',
        'ERR',
        undefined,
        {},
        {
            status,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: code ? { code, message: 'm' } : {}
        }
    )

describe('오류 문구', () => {
    it('서버 코드를 사장님 문장으로', () => {
        expect(ownerErrorCode(http(409, 'OWNER_NEWS_CONFLICT'))).toBe(
            'OWNER_NEWS_CONFLICT'
        )
        expect(
            ownerErrorMessage(http(409, 'OWNER_NEWS_CONFLICT'), 'f')
        ).toContain('최신 내용')
        expect(
            ownerErrorMessage(http(409, 'OWNER_TOO_MANY_NEWS'), 'f')
        ).toContain('10개')
        expect(
            ownerErrorMessage(http(400, 'OWNER_INVALID_BUSINESS_NUMBER'), 'f')
        ).toContain('사업자등록번호')
    })
    it('모르는 코드·연결 끊김', () => {
        expect(ownerErrorMessage(http(500), '실패')).toBe('실패')
        expect(ownerErrorMessage(http(404), '실패')).toContain('찾을 수 없어요')
        expect(
            ownerErrorMessage(new AxiosError('net', 'ERR_NETWORK'), '실패')
        ).toContain('인터넷 연결')
        expect(ownerErrorMessage(new Error('x'), '실패')).toBe('실패')
    })
})

describe('카카오 로그인 주소', () => {
    it('사장님 등록(kakao-owner)으로 보낸다', () => {
        expect(ownerKakaoLoginUrl('', 'https://owner.example.app')).toBe(
            'https://owner.example.app/oauth2/authorization/kakao-owner'
        )
        expect(
            ownerKakaoLoginUrl(
                'https://api.example',
                'https://owner.example.app'
            )
        ).toBe('https://api.example/oauth2/authorization/kakao-owner')
    })
})
