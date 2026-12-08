import { describe, expect, it } from 'vitest'
import { knownLabelMap } from '@/apis/foodCodes'
import {
    CUSTOM_ALLERGY_LIMIT_MESSAGE,
    CUSTOM_FOOD_LIMIT_MESSAGE
} from '@/lib/customAllergy'
import {
    ALLERGY_CHOICES,
    afterProfileSaved,
    classifyCustomAllergy,
    customFoodStep,
    nextAllergies,
    profilePreferences,
    profileSnapshot,
    toggleLabel
} from './profileEditForm'

const tens = (prefix: string) =>
    Array.from({ length: 10 }, (_, i) => `${prefix}${i}음식`)

describe('칩 고르기와 바뀜 비교', () => {
    it('있으면 빼고 없으면 넣는다', () => {
        expect(toggleLabel(['한식'], '한식')).toEqual([])
        expect(toggleLabel(['한식'], '중식')).toEqual(['한식', '중식'])
    })
    it('칩 순서만 다르면 같은 값으로 본다', () => {
        const a = profileSnapshot({
            name: '밥',
            bio: '',
            likes: ['한식', '중식'],
            dislikes: [],
            allergies: ['계란', '생선']
        })
        const b = profileSnapshot({
            name: '밥',
            bio: '',
            likes: ['중식', '한식'],
            dislikes: [],
            allergies: ['생선', '계란']
        })
        expect(a).toBe(b)
        expect(
            profileSnapshot({
                name: '밥',
                bio: '안녕',
                likes: [],
                dislikes: [],
                allergies: []
            })
        ).not.toBe(a)
    })
})

describe('좋아하는/못 먹는 음식 직접 입력', () => {
    it('빈칸은 무시하고 한 글자는 안내한다', () => {
        expect(customFoodStep('like', '  ', [], [])).toEqual({ type: 'none' })
        expect(customFoodStep('like', '파', [], [])).toEqual({
            type: 'toast',
            message: '음식 이름을 두 글자 이상 써 주세요.'
        })
    })
    it('선택지 이름이면 그 칩 이름으로 넣고, 이미 있으면 아무것도 안 한다', () => {
        expect(customFoodStep('like', ' 한식 ', [], [])).toEqual({
            type: 'add',
            name: '한식'
        })
        expect(customFoodStep('like', '한식', ['한식'], [])).toEqual({
            type: 'none'
        })
    })
    it('반대 칸에 있으면 거기서 먼저 지우라고 한다', () => {
        expect(customFoodStep('dislike', '마라탕', [], ['마라탕'])).toEqual({
            type: 'toast',
            message: '마라탕은 좋아하는 음식에 있어요. 거기서 먼저 지워 주세요.'
        })
        expect(customFoodStep('like', '내장류', [], ['내장류'])).toEqual({
            type: 'toast',
            message: '내장류는 못 먹는 음식에 있어요. 거기서 먼저 지워 주세요.'
        })
    })
    it('직접 쓴 글자가 칸 한도(10개)면 더 넣지 않는다', () => {
        expect(customFoodStep('like', '마라탕', tens('가'), [])).toEqual({
            type: 'toast',
            message: CUSTOM_FOOD_LIMIT_MESSAGE
        })
        // 띄어 쓴 선택지 이름은 칩으로 바뀌어 한도를 세지 않는다
        expect(customFoodStep('like', '한 식', tens('가'), [])).toEqual({
            type: 'add',
            name: '한식'
        })
    })
})

describe('알레르기 직접 입력', () => {
    it('못 먹는 음식 선택지 이름이면 그 칸에서 고른다', () => {
        expect(classifyCustomAllergy('내장 류')).toEqual({
            type: 'dislike',
            name: '내장류',
            message: '내장류는 못 먹는 음식에서 선택했어요.'
        })
    })
    it('좋아하는 음식 이름은 받지 않는다', () => {
        expect(classifyCustomAllergy('한식')).toEqual({
            type: 'toast',
            message: '알레르기에는 재료 이름을 써 주세요.'
        })
    })
    it('묶음 재료면 묶음 칩과 글자를 같이 넣는다', () => {
        const kind = classifyCustomAllergy('새우')
        expect(kind).toEqual({
            type: 'allergy',
            label: '새우',
            group: ALLERGY_CHOICES.find(o => o.label === '갑각류')
        })
        if (kind.type !== 'allergy') throw new Error('allergy')
        const known = knownLabelMap()
        expect(
            nextAllergies(['계란'], kind.label, kind.group, v => known.has(v))
        ).toEqual({ next: ['계란', '갑각류', '새우'] })
    })
    it('선택지 이름 그대로면 글자를 따로 넣지 않는다', () => {
        const known = knownLabelMap()
        const group = ALLERGY_CHOICES.find(o => o.label === '생선')
        expect(nextAllergies([], '생선', group, v => known.has(v))).toEqual({
            next: ['생선']
        })
    })
    it('코드 없는 글자가 10개를 넘으면 한도 안내', () => {
        const known = knownLabelMap()
        expect(
            nextAllergies(tens('재료'), '복숭아', undefined, v => known.has(v))
        ).toEqual({ limit: CUSTOM_ALLERGY_LIMIT_MESSAGE })
    })
})

describe('저장 요청 값', () => {
    const known = knownLabelMap()
    it('아는 이름은 코드, 모르는 이름은 직접 입력. 두 칸에 겹친 것은 못 먹는 쪽에서 뺀다', () => {
        const r = profilePreferences(
            {
                likes: ['한식', '마라탕'],
                dislikes: ['내장류', '고수'],
                allergies: ['계란', '복숭아']
            },
            known,
            true
        )
        expect(r.problem).toBeNull()
        expect(r.hasAllergy).toBe(true)
        expect(r.preferences).toEqual({
            likedCodes: [known.get('한식')],
            dislikedCodes: [known.get('내장류')],
            allergyCodes: [known.get('계란')],
            customLikedFoods: ['마라탕'],
            customDislikedFoods: ['고수'],
            customAllergyLabels: ['복숭아']
        })
    })
    it('옛 서버면 직접 입력 음식을 보내지 않고, 넣었으면 막는다', () => {
        const r = profilePreferences(
            { likes: ['마라탕'], dislikes: [], allergies: [] },
            known,
            false
        )
        expect(r.problem).toContain('좋아하는 음식에 넣을 수 없는 항목')
        expect(r.hasAllergy).toBe(false)
        expect(r.preferences).not.toHaveProperty('customLikedFoods')
    })
    it('직접 입력 한도를 넘으면 막는다(알레르기 먼저)', () => {
        expect(
            profilePreferences(
                {
                    likes: [],
                    dislikes: [],
                    allergies: [...tens('재료'), '복숭아']
                },
                known,
                true
            ).problem
        ).toBe(CUSTOM_ALLERGY_LIMIT_MESSAGE)
        expect(
            profilePreferences(
                {
                    likes: [...tens('가'), '나음식'],
                    dislikes: [],
                    allergies: []
                },
                known,
                true
            ).problem
        ).toBe(CUSTOM_FOOD_LIMIT_MESSAGE)
    })
})

describe('이름·소개만 저장됐을 때 기준 값 맞추기', () => {
    const snap = {
        version: 3,
        userName: '밥',
        bio: '',
        profileImageUrl: null,
        items: []
    }
    it('바뀌었으면 버전을 1 올리고 새 값으로 바꾼다', () => {
        expect(
            afterProfileSaved(snap, {
                userName: '밥먹자',
                bio: '',
                profileImageUrl: null
            })
        ).toEqual({ ...snap, version: 4, userName: '밥먹자' })
    })
    it('같으면 버전을 그대로 둔다. 버전이 없으면 없는 채로', () => {
        expect(
            afterProfileSaved(snap, {
                userName: '밥',
                bio: '',
                profileImageUrl: null
            }).version
        ).toBe(3)
        expect(
            afterProfileSaved(
                { ...snap, version: undefined },
                { userName: 'x', bio: '', profileImageUrl: 'http://img' }
            ).version
        ).toBeUndefined()
    })
})
