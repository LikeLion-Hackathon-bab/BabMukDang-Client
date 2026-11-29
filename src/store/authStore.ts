import { create } from 'zustand'
import { persist, PersistOptions } from 'zustand/middleware'
import {
    clearRegisterDraft,
    forgetDraftOnOwnerChange
} from '@/lib/registerDraft'

// 보안 S2: refresh 토큰은 HttpOnly 쿠키에만 있다. Client는 저장하지도 읽지도 않는다.
interface AuthState {
    accessToken: string | null
    username: string | null
    userId: string | null
    profile: {
        profileImageUrl: string | null
        userName: string | null
        bio: string | null
        meetingCount: number | null
    }
    setTokens: ({ accessToken }: { accessToken: string }) => void
    clearTokens: () => void
    setUsername: (username: string) => void
    setUserId: (userId: string) => void
    setProfile: (profile: {
        profileImageUrl: string | null
        userName: string | null
        bio: string | null
        meetingCount: number | null
    }) => void
    logout: () => void
    /** 다른 계정 토큰으로 바꾼다. 이전 계정의 userId·이름·프로필을 한 번에 비운다(중간에 빈 토큰을 저장하지 않음). */
    switchAccount: (accessToken: string) => void
}

// localStorage에 저장될 상태만 정의 (함수 제외)
interface PersistedAuthState {
    accessToken: string | null
    username: string | null
    userId: string | null
    profile: {
        profileImageUrl: string | null
        userName: string | null
        bio: string | null
        meetingCount: number | null
    }
}

const persistConfig: PersistOptions<AuthState, PersistedAuthState> = {
    name: 'auth-storage',
    // version 1: 예전(version 0)에 저장된 refreshToken을 읽어 들이지 않고 버린다.
    version: 1,
    migrate: persisted => {
        const { refreshToken: _legacy, ...rest } = (persisted ??
            {}) as PersistedAuthState & { refreshToken?: unknown }
        void _legacy
        return rest as PersistedAuthState
    },
    partialize: (state): PersistedAuthState => ({
        accessToken: state.accessToken,
        username: state.username,
        userId: state.userId,
        profile: state.profile
    })
}

export const useAuthStore = create<AuthState>()(
    persist(
        set => ({
            accessToken: null,
            username: null,
            userId: null,
            profile: {
                profileImageUrl: null,
                userName: null,
                bio: null,
                meetingCount: null
            },
            setTokens: ({ accessToken }: { accessToken: string }) =>
                set(state => {
                    // 다른 회원으로 바뀌었으면 이전 회원의 가입 입력 초안을 지운다
                    forgetDraftOnOwnerChange(state.accessToken, accessToken)
                    return { accessToken }
                }),
            clearTokens: () => set({ accessToken: null }),
            setUsername: (username: string) => set({ username }),
            setUserId: (userId: string) => set({ userId }),
            setProfile: (profile: {
                profileImageUrl: string | null
                userName: string | null
                bio: string | null
                meetingCount: number | null
            }) => set({ profile }),
            switchAccount: (accessToken: string) => {
                // 가입 입력 초안도 이전 계정 것이라 지운다(가입 화면을 연 적 없는 탭도)
                clearRegisterDraft()
                set({
                    accessToken,
                    username: null,
                    userId: null,
                    profile: {
                        profileImageUrl: null,
                        userName: null,
                        bio: null,
                        meetingCount: null
                    }
                })
            },
            logout: () => {
                clearRegisterDraft()
                set({
                    accessToken: null,
                    username: null,
                    userId: null,
                    profile: {
                        profileImageUrl: null,
                        userName: null,
                        bio: null,
                        meetingCount: null
                    }
                })
            }
        }),
        persistConfig
    )
)
