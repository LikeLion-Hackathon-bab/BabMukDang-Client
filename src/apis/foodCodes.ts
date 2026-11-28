// 온보딩·프로필 수정에서 쓰는 음식 선택지.
// Spring은 8자리 숫자 코드(food_code.code)만 받는다(ProfileOnboardingRequest CODE_REGEX).
// 아래 코드는 AI 음식 분류 코드(예: 03021005 불고기)와 겹치지 않도록 90xxxxxx 대역을 쓴다.
// Spring food_code 테이블에 같은 코드·라벨이 있어야 저장된다(qa-cloud/client-profile/spring.patch).
export type FoodOption = {
    code: string
    label: string
    // 알레르기 화면에서 고른 항목이 Spring의 어느 목록으로 저장되는지
    kind: 'like' | 'dislike' | 'allergy'
}

// 피그마 "좋아하는 메뉴와 테마를 골라주세요." (2070:8525~8541)
export const PREFER_OPTIONS: FoodOption[] = [
    { code: '90010001', label: '한식', kind: 'like' },
    { code: '90010002', label: '중식', kind: 'like' },
    { code: '90010003', label: '일식', kind: 'like' },
    { code: '90010004', label: '양식', kind: 'like' },
    { code: '90010005', label: '아시안식', kind: 'like' },
    { code: '90010006', label: '분식', kind: 'like' },
    { code: '90010007', label: '패스트푸드', kind: 'like' },
    { code: '90010008', label: '채식/비건', kind: 'like' },
    { code: '90010009', label: '카페/디저트', kind: 'like' }
]

// 피그마 "알레르기나 못먹는 음식이 있다면 골라주세요." (2139:11795~11807, 2070:8476~8581)
// 법정 알레르기 식품은 allergy, 취향상 못 먹는 항목은 dislike로 저장한다.
export const ALLERGY_OPTIONS: FoodOption[] = [
    { code: '90020001', label: '계란', kind: 'allergy' },
    { code: '90020002', label: '유제품', kind: 'allergy' },
    { code: '90020003', label: '과일류', kind: 'allergy' },
    { code: '90020004', label: '견과류', kind: 'allergy' },
    { code: '90020005', label: '갑각류', kind: 'allergy' },
    { code: '90020006', label: '생선', kind: 'allergy' },
    { code: '90020007', label: '밀가루', kind: 'allergy' },
    { code: '90020008', label: '내장류', kind: 'dislike' },
    { code: '90020009', label: '강한 향신료', kind: 'dislike' },
    { code: '90020010', label: '비린 해산물', kind: 'dislike' },
    { code: '90020011', label: '특수부위', kind: 'dislike' },
    { code: '90020012', label: '특이 식감', kind: 'dislike' }
]

export const ALL_FOOD_OPTIONS = [...PREFER_OPTIONS, ...ALLERGY_OPTIONS]

export type PreferenceSelection = {
    likedCodes: string[]
    dislikedCodes: string[]
    allergyCodes: string[]
    // 선택지에 없는 직접 입력 항목. 현재 Spring에는 저장 필드가 없다(spring.patch 참고).
    customLikedLabels: string[]
    customDislikedLabels: string[]
    customAllergyLabels: string[]
}

// 라벨 목록을 코드로 바꾼다. 아는 라벨이면 코드, 모르는 라벨은 직접 입력으로 남긴다.
export const labelsToCodes = (
    labels: string[],
    known: Map<string, string>
): { codes: string[]; custom: string[] } => {
    const codes: string[] = []
    const custom: string[] = []
    for (const raw of labels) {
        const label = raw.trim()
        if (!label) continue
        const code = known.get(label)
        if (code) {
            if (!codes.includes(code)) codes.push(code)
        } else if (!custom.includes(label)) {
            custom.push(label)
        }
    }
    return { codes, custom }
}

export const knownLabelMap = (
    extra: { code: string; label: string }[] = []
): Map<string, string> => {
    const map = new Map<string, string>()
    for (const o of ALL_FOOD_OPTIONS) map.set(o.label, o.code)
    for (const o of extra) if (o.code && o.label) map.set(o.label, o.code)
    return map
}
