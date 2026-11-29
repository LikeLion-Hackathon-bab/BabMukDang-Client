import { create } from 'zustand'

// 온보딩 세 화면(프로필 → 선호 → 알레르기)의 입력을 마지막 저장까지 들고 있는다.
interface RegisterStore {
    userName: string
    file: File | null
    previewUrl: string | null
    likedCodes: string[]
    customLikedLabels: string[]
    cantEatCodes: string[]
    customCantEatLabels: string[]
    /** 이번 접속에서 가입 저장을 마쳤는지. 새로고침하면 사라진다(저장하지 않음) */
    completed: boolean
    setProfileDraft: (draft: {
        userName: string
        file: File | null
        previewUrl: string | null
    }) => void
    setLikes: (codes: string[], custom: string[]) => void
    setCantEat: (codes: string[], custom: string[]) => void
    reset: () => void
    /** 가입 저장 성공 뒤: 입력값을 비우고 완료 표시를 남긴다 */
    complete: () => void
}

const initial = {
    userName: '',
    file: null,
    previewUrl: null,
    likedCodes: [],
    customLikedLabels: [],
    cantEatCodes: [],
    customCantEatLabels: [],
    completed: false
}

export const useRegisterStore = create<RegisterStore>(set => ({
    ...initial,
    // 새로 입력을 시작하면 이전 완료 표시는 지운다.
    setProfileDraft: draft => set({ ...draft, completed: false }),
    setLikes: (likedCodes, customLikedLabels) =>
        set({ likedCodes, customLikedLabels }),
    setCantEat: (cantEatCodes, customCantEatLabels) =>
        set({ cantEatCodes, customCantEatLabels }),
    reset: () => set(initial),
    complete: () => set({ ...initial, completed: true })
}))
