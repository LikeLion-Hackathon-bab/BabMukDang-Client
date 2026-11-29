import { isAxiosError } from 'axios'

// Spring MemberCustomAllergy.MAX_COUNT, MAX_LENGTH와 같은 값.
export const CUSTOM_ALLERGY_MAX = 10
export const CUSTOM_ALLERGY_MAX_LENGTH = 20

export const CUSTOM_ALLERGY_LIMIT_MESSAGE = `목록에 없는 알레르기는 ${CUSTOM_ALLERGY_MAX}개까지 넣을 수 있어요.`

const PREFERENCE_ERROR_COPY: Record<string, string> = {
    TOO_MANY_CUSTOM_ALLERGIES: `직접 입력한 알레르기는 ${CUSTOM_ALLERGY_MAX}개까지 저장할 수 있어요. 몇 개를 지워 주세요.`,
    CUSTOM_ALLERGY_TOO_LONG: `직접 입력한 알레르기는 ${CUSTOM_ALLERGY_MAX_LENGTH}자까지 쓸 수 있어요.`,
    // TimeToEat#326 약관 동의
    ALLERGY_CONSENT_REQUIRED:
        '알레르기를 저장하려면 알레르기 정보 수집·이용에 동의해 주세요.',
    REQUIRED_TERMS_NOT_AGREED: '필수 약관에 동의해 주세요.'
}

// 취향 저장 실패를 화면 문구로 바꾼다. 다시 해도 안 되는 오류는 따로 안내한다.
export const preferenceSaveErrorMessage = (e: unknown, fallback: string) => {
    if (!isAxiosError(e)) return fallback
    const code = (e.response?.data as { code?: string } | undefined)?.code
    return (code && PREFERENCE_ERROR_COPY[code]) || fallback
}
