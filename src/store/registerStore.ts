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
    setProfileDraft: (draft: {
        userName: string
        file: File | null
        previewUrl: string | null
    }) => void
    setLikes: (codes: string[], custom: string[]) => void
    setCantEat: (codes: string[], custom: string[]) => void
    reset: () => void
}

const initial = {
    userName: '',
    file: null,
    previewUrl: null,
    likedCodes: [],
    customLikedLabels: [],
    cantEatCodes: [],
    customCantEatLabels: []
}

export const useRegisterStore = create<RegisterStore>(set => ({
    ...initial,
    setProfileDraft: draft => set(draft),
    setLikes: (likedCodes, customLikedLabels) =>
        set({ likedCodes, customLikedLabels }),
    setCantEat: (cantEatCodes, customCantEatLabels) =>
        set({ cantEatCodes, customCantEatLabels }),
    reset: () => set(initial)
}))
