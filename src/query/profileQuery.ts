import {
    getMemberProfile,
    getMemberProfileDetail,
    getMyProfile,
    getMyProfileDetail,
    updateMyProfile,
    UpdateProfileRequest
} from '@/apis/profile'
import { postOnboardingPreference } from '@/apis/preference'
import { uploadProfileImage } from './registerQuery'
import { useAuthStore } from '@/store'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const useGetMyProfile = () => {
    return useQuery({
        queryKey: ['myProfile'],
        queryFn: getMyProfile
    })
}

export const useGetMyProfileDetail = () => {
    return useQuery({
        queryKey: ['myProfileDetail'],
        queryFn: () => getMyProfileDetail()
    })
}

export const useGetMemberProfile = (memberId: number) => {
    return useQuery({
        queryKey: ['memberProfile', memberId],
        queryFn: () => getMemberProfile(memberId)
    })
}

export const useGetMemberProfileDetail = (memberId: number) => {
    return useQuery({
        queryKey: ['memberProfileDetail', memberId],
        queryFn: () => getMemberProfileDetail(memberId),
        enabled: Number.isInteger(memberId) && memberId > 0,
        retry: false
    })
}

export const useUpdateMyProfile = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    return useMutation({
        mutationFn: (data: UpdateProfileRequest) => updateMyProfile(data),
        onSuccess,
        onError
    })
}

type SaveProfileVars = {
    userName: string
    bio: string
    profileImageUrl: string | null
    file: File | null
    preferences: {
        likedCodes: string[]
        dislikedCodes: string[]
        allergyCodes: string[]
        customLikedLabels: string[]
        customDislikedLabels: string[]
        customAllergyLabels: string[]
    }
    // 현재 서버에 저장된 코드(프로필 상세에서 읽은 값)
    saved: { likes: string[]; dislikes: string[]; allergies: string[] }
}

const keepsSavedCodes = (
    next: SaveProfileVars['preferences'],
    saved: SaveProfileVars['saved']
) =>
    next.likedCodes.some(code => saved.likes.includes(code)) ||
    next.dislikedCodes.some(code => saved.dislikes.includes(code)) ||
    next.allergyCodes.some(code => saved.allergies.includes(code))

// 프로필 수정 저장: 새 사진 업로드 → PATCH /members/me/profile → POST /preferences/onboarding
export const useSaveMyProfile = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: async ({
            file,
            profileImageUrl,
            preferences,
            saved,
            ...profile
        }: SaveProfileVars) => {
            const imageUrl = file
                ? await uploadProfileImage(file)
                : profileImageUrl
            await updateMyProfile({
                ...profile,
                profileImageUrl: imageUrl ?? ''
            })
            // Spring 9b5f192 PreferenceCommandService.replace()는 기존 행 delete보다
            // 새 행 insert가 먼저 flush되어, 이미 저장된 코드를 다시 보내면 uk_member_food_type
            // 중복으로 500이 난다(spring.patch). 겹치는 코드가 있으면 먼저 비운 뒤 저장한다.
            if (keepsSavedCodes(preferences, saved)) {
                await postOnboardingPreference({
                    likedCodes: [],
                    dislikedCodes: [],
                    allergyCodes: []
                })
            }
            await postOnboardingPreference(preferences)
            return { ...profile, profileImageUrl: imageUrl }
        },
        onSuccess: saved => {
            const auth = useAuthStore.getState()
            auth.setUsername(saved.userName)
            auth.setProfile({
                ...auth.profile,
                userName: saved.userName,
                bio: saved.bio,
                profileImageUrl: saved.profileImageUrl
            })
            cache.invalidateQueries({ queryKey: ['myProfile'] })
            cache.invalidateQueries({ queryKey: ['myProfileDetail'] })
            onSuccess()
        },
        onError
    })
}

export const useGetProfiles = (memberIds: number[]) => {
    return useQuery({
        queryKey: ['memberProfiles', memberIds],
        queryFn: async () => {
            const profiles = await Promise.all(
                memberIds.map(id => getMemberProfile(id))
            )
            return profiles.map(profile => ({
                memberId: profile.data.memberId,
                username: profile.data.userName
            }))
        },
        enabled: memberIds.length > 0
    })
}
