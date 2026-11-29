// Spring MemberCustomAllergy 와 같은 한도(CE-21). 넘기면 서버가 400 을 주는데,
// 화면은 "잠시 후 다시 시도"만 보여 줘서 다시 해도 안 되는 이유를 알 수 없었다.
export const CUSTOM_ALLERGY_MAX_COUNT = 10
export const CUSTOM_ALLERGY_MAX_LENGTH = 20

export const CUSTOM_ALLERGY_COUNT_MESSAGE = `직접 입력한 알레르기는 ${CUSTOM_ALLERGY_MAX_COUNT}개까지 저장할 수 있어요.`
export const CUSTOM_ALLERGY_LENGTH_MESSAGE = `알레르기는 ${CUSTOM_ALLERGY_MAX_LENGTH}자까지 입력할 수 있어요.`

/** 저장 전에 한도를 확인한다. 문제가 없으면 null */
export const customAllergyProblem = (labels: string[]): string | null => {
    if (labels.some(label => label.length > CUSTOM_ALLERGY_MAX_LENGTH))
        return CUSTOM_ALLERGY_LENGTH_MESSAGE
    if (new Set(labels).size > CUSTOM_ALLERGY_MAX_COUNT)
        return CUSTOM_ALLERGY_COUNT_MESSAGE
    return null
}
