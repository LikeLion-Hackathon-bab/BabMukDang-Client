// 내 정보 수정(ProfileEditPage)의 순수 계산: 칩 고르기, 직접 입력, 저장 전 검사, 저장 요청 값.
import {
    ALLERGY_OPTIONS,
    PREFER_OPTIONS,
    labelsToCodes,
    type FoodOption
} from '@/apis/foodCodes'
import { allergyGroupOf, josa } from '@/lib/allergyGroup'
import {
    CUSTOM_ALLERGY_LIMIT_MESSAGE,
    CUSTOM_ALLERGY_MAX,
    CUSTOM_FOOD_LIMIT_MESSAGE,
    CUSTOM_FOOD_MAX
} from '@/lib/customAllergy'
import { unsavableFoodMessage } from '@/lib/profileFoodCheck'

// 온보딩과 같은 선택지. 알레르기 화면의 12개를 저장되는 칸(알레르기·못 먹는 음식)에 맞게 나눈다.
export const DISLIKE_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'dislike')
export const ALLERGY_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'allergy')

export const addLimitHint = (max: number) =>
    `직접 추가는 ${max}개까지 할 수 있어요.`

// 선택지에 없는 값(예전 직접 입력, 다른 칸 선택지)
export const notIn = (values: string[], options: { label: string }[]) =>
    values.filter(v => !options.some(o => o.label === v))

export const toggleLabel = (values: string[], label: string) =>
    values.includes(label)
        ? values.filter(v => v !== label)
        : [...values, label]

export type ProfileFields = {
    name: string
    bio: string
    likes: string[]
    dislikes: string[]
    allergies: string[]
}
// 칸을 채운 그때 값과 견주려고 만든 글자. 칩 순서는 따지지 않는다(DS-16).
export const profileSnapshot = (v: ProfileFields) =>
    JSON.stringify([
        v.name,
        v.bio,
        [...v.likes].sort(),
        [...v.dislikes].sort(),
        [...v.allergies].sort()
    ])

// 결과: 아무것도 안 함 / 안내 / 칸에 넣기
export type FormStep =
    | { type: 'none' }
    | { type: 'toast'; message: string }
    | { type: 'add'; name: string }

/**
 * 직접 입력한 좋아하는/못 먹는 음식. 선택지 이름이면 그 칩을 고르고, 아니면 글자로 넣는다.
 * mine 은 넣을 칸, other 는 반대 칸의 지금 값.
 */
export function customFoodStep(
    kind: 'like' | 'dislike',
    raw: string,
    mine: string[],
    other: string[]
): FormStep {
    const label = raw.trim()
    if (!label) return { type: 'none' }
    // 추천은 메뉴 이름에서 두 글자 이상만 찾는다(한 글자 '파'는 파스타까지 걸림).
    if (label.length < 2)
        return { type: 'toast', message: '음식 이름을 두 글자 이상 써 주세요.' }
    const [options, otherName]: [FoodOption[], string] =
        kind === 'like'
            ? [PREFER_OPTIONS, '못 먹는 음식']
            : [DISLIKE_CHOICES, '좋아하는 음식']
    const option = allergyGroupOf(label, options)
    const name = option && options.includes(option) ? option.label : label
    if (mine.includes(name)) return { type: 'none' }
    // 서버는 같은 음식이 두 칸에 함께 있으면 저장을 막는다.
    if (other.includes(name))
        return {
            type: 'toast',
            message: `${name}${josa(name, '은', '는')} ${otherName}에 있어요. 거기서 먼저 지워 주세요.`
        }
    if (name === label && notIn(mine, options).length >= CUSTOM_FOOD_MAX)
        return { type: 'toast', message: CUSTOM_FOOD_LIMIT_MESSAGE }
    return { type: 'add', name }
}

/**
 * 알레르기 칸에 직접 쓴 글자를 동의 묻기 전에 나눈다.
 * - dislike: 못 먹는 음식 선택지 이름이라 그 칸에서 고른다
 * - toast: 좋아하는 음식 이름이라 받지 않는다
 * - allergy: 알레르기로 넣는다(동의 뒤 nextAllergies). 묶음 재료(새우 → 갑각류)면 group 이 있다
 */
export type CustomAllergyKind =
    | { type: 'none' }
    | { type: 'dislike'; name: string; message: string }
    | { type: 'toast'; message: string }
    | { type: 'allergy'; label: string; group: FoodOption | undefined }

export function classifyCustomAllergy(raw: string): CustomAllergyKind {
    const label = raw.trim()
    if (!label) return { type: 'none' }
    // 다른 칸 선택지 이름이면 그 칸에서 고르게 한다(띄어쓰기는 무시).
    const dislike = allergyGroupOf(label, DISLIKE_CHOICES)
    if (dislike && DISLIKE_CHOICES.includes(dislike)) {
        const name = dislike.label
        return {
            type: 'dislike',
            name,
            message: `${name}${josa(name, '은', '는')} 못 먹는 음식에서 선택했어요.`
        }
    }
    if (allergyGroupOf(label, PREFER_OPTIONS))
        return { type: 'toast', message: '알레르기에는 재료 이름을 써 주세요.' }
    return {
        type: 'allergy',
        label,
        group: allergyGroupOf(label, ALLERGY_CHOICES)
    }
}

/** 알레르기 목록에 더한 결과. 서버 한도(10개)는 코드가 없는 글자만 센다 */
export function nextAllergies(
    allergies: string[],
    label: string,
    group: FoodOption | undefined,
    isCode: (label: string) => boolean
): { next: string[] } | { limit: string } {
    const typed = group && group.label === label ? [] : [label]
    const next = Array.from(
        new Set([...allergies, ...(group ? [group.label] : []), ...typed])
    )
    if (next.filter(v => !isCode(v)).length > CUSTOM_ALLERGY_MAX)
        return { limit: CUSTOM_ALLERGY_LIMIT_MESSAGE }
    return { next }
}

/** 저장 요청의 취향 값. 칸마다 아는 이름은 코드로, 모르는 이름은 직접 입력으로 나눈다 */
export function profilePreferences(
    v: Pick<ProfileFields, 'likes' | 'dislikes' | 'allergies'>,
    known: Map<string, string>,
    canTypeFoods: boolean
) {
    const liked = labelsToCodes(v.likes, known)
    const disliked = labelsToCodes(v.dislikes, known)
    const allergy = labelsToCodes(v.allergies, known)
    // 저장되지 않는 입력은 조용히 빼지 않고 알려서 고치게 한다(G1-04).
    // 옛 서버는 직접 입력한 좋아하는/못 먹는 음식을 저장하지 않으므로 그 값도 알린다.
    // 새 서버는 직접 입력을 저장하므로 두 칸에 같은 음식이 있는지만 저장 전에 본다.
    const problem =
        unsavableFoodMessage(v.likes, v.dislikes, known, canTypeFoods) ||
        // 서버가 직접 입력 알레르기를 10개까지만 받는다. 넘으면 이름만 바뀌고 취향은 실패한다.
        (allergy.custom.length > CUSTOM_ALLERGY_MAX
            ? CUSTOM_ALLERGY_LIMIT_MESSAGE
            : null) ||
        (liked.custom.length > CUSTOM_FOOD_MAX ||
        disliked.custom.length > CUSTOM_FOOD_MAX
            ? CUSTOM_FOOD_LIMIT_MESSAGE
            : null)
    // 알레르기 칸에 넣은 선택지가 비선호 분류라도 사용자가 넣은 칸을 따른다.
    const preferences = {
        likedCodes: liked.codes,
        dislikedCodes: disliked.codes.filter(
            code => !liked.codes.includes(code)
        ),
        allergyCodes: allergy.codes,
        ...(canTypeFoods
            ? {
                  customLikedFoods: liked.custom,
                  customDislikedFoods: disliked.custom.filter(
                      label => !liked.custom.includes(label)
                  )
              }
            : {}),
        customAllergyLabels: allergy.custom
    }
    return {
        problem: problem || null,
        hasAllergy: allergy.codes.length + allergy.custom.length > 0,
        preferences
    }
}

export type SavedBase = {
    version?: number
    userName: string
    bio: string
    profileImageUrl: string | null
}
/**
 * 이름·소개는 저장됐고 취향만 실패했을 때 기준 값을 맞춘다. 서버는 잠금 안에서 우리 버전을 확인한 뒤
 * 값이 바뀌었을 때만 +1 했으니 같은 계산을 한다. 그래야 다시 누를 때 내 저장끼리 409가 나지 않는다.
 */
export function afterProfileSaved<T extends SavedBase>(
    snap: T,
    saved: { userName: string; bio: string; profileImageUrl: string | null }
): T {
    const changed =
        snap.userName !== saved.userName ||
        snap.bio !== saved.bio ||
        snap.profileImageUrl !== saved.profileImageUrl
    return {
        ...snap,
        version:
            changed && snap.version !== undefined
                ? snap.version + 1
                : snap.version,
        userName: saved.userName,
        bio: saved.bio,
        profileImageUrl: saved.profileImageUrl
    }
}
