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
    /** 사진이 빠졌다는 안내를 닫는다(사진 없이 가입) */
    dismissPhotoLost: () => void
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
    // 가입을 마친 뒤(완료 화면에서 뒤로 와서 고친 값)는 초안으로 남기지 않는다
    if (s.completed) return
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
    dismissPhotoLost: () => {
        set({ photoLost: false })
        persist(get())
    },
    // 새로 입력을 시작하면 이전 완료 표시는 지운다.
    setProfileDraft: draft => {
        set({
            ...draft,
            nameInput: draft.userName,
            // 다음을 눌렀으면 사진 안내는 끝(다시 골랐거나 사진 없이 가기로 했다)
            photoLost: false,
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
    const before = tokenSubject(prev.accessToken)
    if (now === before) return
    const s = useRegisterStore.getState()
    if (now === null) {
        s.reset()
        return
    }
    if (before === null) {
        // 로그인 직후 토큰이 막 왔다. 그 사이 쓴 입력이 있으면 이 회원 초안으로 저장하고, 없으면 저장된 초안을 불러온다
        if (s.nameInput || s.userName || s.likedCodes.length || s.file) {
            persist(s)
            return
        }
        useRegisterStore.setState(restored())
        return
    }
    // 다른 계정으로 바뀜: 저장된 초안이 다른 회원 것이면 restored() 가 지운다
    useRegisterStore.setState(restored())
})
