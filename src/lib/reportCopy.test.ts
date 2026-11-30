import { describe, expect, it } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'

import {
    REPORT_STATUS_LABEL,
    formatReportDate,
    reportErrorMessage,
    reportReasonLabel
} from './reportCopy'

const err = (status: number, code?: string) =>
    new AxiosError('x', 'ERR', undefined, undefined, {
        status,
        data: { code, message: '' }
    } as AxiosResponse)

describe('신고 문구', () => {
    it('오류 code 를 화면 문구로 바꾼다', () => {
        expect(reportErrorMessage(err(409, 'REPORT_DUPLICATE'))).toBe(
            '이미 신고한 대상이에요.'
        )
        expect(reportErrorMessage(err(429, 'REPORT_TOO_MANY'))).toContain(
            '내일'
        )
        expect(reportErrorMessage(err(400, 'REPORT_SELF'))).toContain('나를')
        expect(
            reportErrorMessage(err(400, 'REPORT_DETAIL_REQUIRED'))
        ).toContain('기타')
        expect(reportErrorMessage(err(400, 'VALIDATION'))).toBe(
            '신고 내용을 다시 확인해 주세요.'
        )
        expect(reportErrorMessage(new Error('net'))).toContain('잠시 후')
    })

    it('사유·상태 이름과 날짜', () => {
        expect(reportReasonLabel('PRIVACY')).toBe('개인정보 노출')
        expect(REPORT_STATUS_LABEL.DISMISSED).toBe('처리 완료: 문제 없음')
        expect(formatReportDate('2026-11-29T23:30:00')).toBe('2026.11.29')
        expect(formatReportDate(null)).toBe('')
    })
})
