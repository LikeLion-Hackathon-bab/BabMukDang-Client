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
}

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
            ...profile
        }: SaveProfileVars) => {
            const imageUrl = file
                ? await uploadProfileImage(file)
                : profileImageUrl
            await updateMyProfile({
                ...profile,
                profileImageUrl: imageUrl ?? ''
            })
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
