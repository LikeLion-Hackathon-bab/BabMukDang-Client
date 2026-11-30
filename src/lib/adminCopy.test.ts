import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'

import {
    REPORT_CONFLICT_MESSAGE,
    isAdminForbidden,
    isReportConflict,
    moderationErrorMessage
} from './adminCopy'

const err = (status: number, code?: string) =>
    new AxiosError('x', 'ERR', undefined, undefined, {
        status,
        data: { code, message: '' }
    } as AxiosResponse)

describe('관리자 문구', () => {
    it('먼저 처리됨·버전 충돌은 다시 받기로 본다', () => {
        expect(isReportConflict(err(409, 'REPORT_CONFLICT'))).toBe(true)
        expect(isReportConflict(err(409, 'REPORT_ALREADY_RESOLVED'))).toBe(true)
        expect(isReportConflict(err(409, 'REPORT_DUPLICATE'))).toBe(false)
        expect(moderationErrorMessage(err(409, 'REPORT_CONFLICT'))).toBe(
            REPORT_CONFLICT_MESSAGE
        )
    })

    it('403 은 관리자 아님', () => {
        expect(isAdminForbidden(err(403, 'ADMIN_ONLY'))).toBe(true)
        expect(isAdminForbidden(err(404))).toBe(false)
        expect(isAdminForbidden(new Error('x'))).toBe(false)
    })

    it('처리 오류 code 를 화면 문구로', () => {
        expect(
            moderationErrorMessage(err(400, 'MODERATION_REASON_REQUIRED'))
        ).toBe('처리 사유를 적어 주세요.')
        expect(
            moderationErrorMessage(err(403, 'MODERATION_ADMIN_TARGET'))
        ).toBe('관리자 계정은 처리할 수 없어요.')
        expect(moderationErrorMessage(err(404, 'MODERATION_TARGET_GONE'))).toBe(
            '대상이 이미 지워졌어요.'
        )
    })
})
