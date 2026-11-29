// E2E-10 회귀: 프로필(취향) 저장에 성공하면 메뉴 추천 캐시를 버린다.
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

vi.mock('@/apis/profile', () => ({
    getMemberProfile: vi.fn(),
    getMemberProfileDetail: vi.fn(),
    getMyProfile: vi.fn(),
    getMyProfileDetail: vi.fn(),
    updateMyProfile: vi.fn(async () => ({}))
}))
vi.mock('@/apis/preference', () => ({
    postOnboardingPreference: vi.fn(async () => ({}))
}))
vi.mock('./registerQuery', () => ({ uploadProfileImage: vi.fn() }))
vi.mock('@/store', () => {
    const state = {
        profile: {},
        setUsername: () => {},
        setProfile: () => {}
    }
    return { useAuthStore: { getState: () => state } }
})

import { useSaveMyProfile } from './profileQuery'

describe('useSaveMyProfile', () => {
    it("저장 성공 시 ['menu-recommendation'] 을 무효화한다", async () => {
        const cache = new QueryClient()
        const invalidate = vi.spyOn(cache, 'invalidateQueries')
        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={cache}>{children}</QueryClientProvider>
        )
        const onSuccess = vi.fn()
        const { result } = renderHook(
            () => useSaveMyProfile(onSuccess, () => {}),
            { wrapper }
        )
        act(() =>
            result.current.mutate({
                userName: '밥',
                bio: '',
                profileImageUrl: null,
                file: null,
                preferences: {
                    likedCodes: [],
                    dislikedCodes: [],
                    allergyCodes: [],
                    customLikedLabels: [],
                    customDislikedLabels: [],
                    customAllergyLabels: []
                },
                saved: { likes: [], dislikes: [], allergies: [] }
            })
        )
        await waitFor(() => expect(onSuccess).toHaveBeenCalled())
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: ['menu-recommendation']
        })
    })
})
