import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { CUSTOM_ALLERGY_MAX, preferenceSaveErrorMessage } from './customAllergy'

const FALLBACK = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'

const springError = (status: number, code: string) =>
    new AxiosError('fail', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code, message: '서버 문구' }
    })

describe('직접 입력 알레르기 개수(CE-21)', () => {
    it('서버 MAX_COUNT와 같은 10개', () => {
        expect(CUSTOM_ALLERGY_MAX).toBe(10)
    })

    it('개수·길이 초과는 다시 시도 대신 고칠 방법을 안내한다', () => {
        expect(
            preferenceSaveErrorMessage(
                springError(400, 'TOO_MANY_CUSTOM_ALLERGIES'),
                FALLBACK
            )
        ).toBe(
            '직접 입력한 알레르기는 10개까지 저장할 수 있어요. 몇 개를 지워 주세요.'
        )
        expect(
            preferenceSaveErrorMessage(
                springError(400, 'CUSTOM_ALLERGY_TOO_LONG'),
                FALLBACK
            )
        ).toBe('직접 입력한 알레르기는 20자까지 쓸 수 있어요.')
    })

    it('그 밖의 오류는 기본 문구', () => {
        expect(
            preferenceSaveErrorMessage(springError(500, 'GLOBAL_500'), FALLBACK)
        ).toBe(FALLBACK)
        expect(preferenceSaveErrorMessage(new Error('x'), FALLBACK)).toBe(
            FALLBACK
        )
    })
})
