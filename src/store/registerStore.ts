import { create } from 'zustand'
import { tokenSubject } from '@/apis/client'
import {
    clearRegisterDraft,
    loadRegisterDraft,
    saveRegisterDraft
} from '@/lib/registerDraft'
import { useAuthStore } from './authStore'

// 온보딩 세 화면(프로필 → 선호 → 알레르기)의 입력을 마지막 저장까지 들고 있는다.
// 이름·좋아하는 메뉴는 탭 안에 초안으로 남겨 새로고침해도 이어 쓴다(lib/registerDraft).
// 알레르기·못 먹는 음식과 사진은 남기지 않는다.
interface RegisterStore {
    /** 이름 칸에 쓰고 있는 글자. 새로고침 뒤 칸을 다시 채운다 */
    nameInput: string
    userName: string
    file: File | null
    previewUrl: string | null
    likedCodes: string[]
    customLikedLabels: string[]
    cantEatCodes: string[]
    customCantEatLabels: string[]
    /** 초안에 사진이 있었는데 새로고침으로 사라졌다. 다시 고르라고 알린다 */
    photoLost: boolean
    /** 이번 접속에서 가입 저장을 마쳤는지. 새로고침하면 사라진다(저장하지 않음) */
    completed: boolean
    setNameInput: (nameInput: string) => void
    /** 사진을 고른 즉시. 사진 자체는 초안에 넣지 않고 골랐다는 사실만 남긴다 */
    setPhoto: (file: File) => void
    setProfileDraft: (draft: {
        userName: string
        file: File | null
        previewUrl: string | null
    }) => void
    setLikes: (codes: string[], custom: string[]) => void
    setCantEat: (codes: string[], custom: string[]) => void
    reset: () => void
    /** 가입 저장 성공 뒤: 입력값과 초안을 비우고 완료 표시를 남긴다 */
    complete: () => void
}

const empty = {
    nameInput: '',
    userName: '',
    file: null,
    previewUrl: null,
    likedCodes: [],
    customLikedLabels: [],
    cantEatCodes: [],
    customCantEatLabels: [],
    photoLost: false,
    completed: false
}

const currentOwner = () => tokenSubject(useAuthStore.getState().accessToken)

function restored() {
    const draft = loadRegisterDraft(currentOwner())
    if (!draft) return empty
    const { hadPhoto, ...rest } = draft
    return { ...empty, ...rest, photoLost: hadPhoto }
}

function persist(s: RegisterStore) {
    saveRegisterDraft(currentOwner(), {
        nameInput: s.nameInput,
        userName: s.userName,
        likedCodes: s.likedCodes,
        customLikedLabels: s.customLikedLabels,
        hadPhoto: s.file !== null || s.photoLost
    })
}

export const useRegisterStore = create<RegisterStore>((set, get) => ({
    ...restored(),
    setNameInput: nameInput => {
        set({ nameInput })
        persist(get())
    },
    setPhoto: file => {
        set({ file, photoLost: false })
        persist(get())
    },
    // 새로 입력을 시작하면 이전 완료 표시는 지운다.
    setProfileDraft: draft => {
        set({
            ...draft,
            nameInput: draft.userName,
            // 사진을 새로 골랐으면 '다시 골라 주세요' 안내는 끝
            photoLost: draft.file ? false : get().photoLost,
            completed: false
        })
        persist(get())
    },
    setLikes: (likedCodes, customLikedLabels) => {
        set({ likedCodes, customLikedLabels })
        persist(get())
    },
    // 알레르기·못 먹는 음식은 초안에 넣지 않는다(건강 정보)
    setCantEat: (cantEatCodes, customCantEatLabels) =>
        set({ cantEatCodes, customCantEatLabels }),
    reset: () => {
        set(empty)
        clearRegisterDraft()
    },
    complete: () => {
        set({ ...empty, completed: true })
        clearRegisterDraft()
    }
}))

// 로그아웃하거나 다른 계정으로 바뀌면 이전 계정의 입력을 지운다. 토큰 갱신(같은 회원)은 그대로 둔다.
useAuthStore.subscribe((state, prev) => {
    const now = tokenSubject(state.accessToken)
    if (now === tokenSubject(prev.accessToken)) return
    const s = useRegisterStore.getState()
    if (now === null) {
        s.reset()
        return
    }
    // 로그인 전 화면에서 막 로그인한 경우: 이 회원의 초안이 있으면 불러오고, 없으면 비운다
    useRegisterStore.setState(restored())
})
