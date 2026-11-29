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
import {
    useMutation,
    useQueries,
    useQuery,
    useQueryClient
} from '@tanstack/react-query'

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
        customAllergyLabels: string[]
        // 옛 서버면 보내지 않는다(undefined). 새 서버는 보내지 않은 칸을 그대로 둔다.
        customLikedFoods?: string[]
        customDislikedFoods?: string[]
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
            // 취향이 바뀌면 메뉴 추천도 새로 받는다.
            cache.invalidateQueries({ queryKey: ['menu-recommendation'] })
            onSuccess()
        },
        onError
    })
}

// 게시물 태그 이름. 친구별로 캐시(['memberProfile', id])해 피드 카드마다 같은 친구를 다시 받지 않는다.
// 한 명을 못 받아도(탈퇴·404) 나머지 이름은 보인다.
export const useGetProfiles = (memberIds: number[]) => {
    return useQueries({
        queries: memberIds.map(id => ({
            queryKey: ['memberProfile', id],
            queryFn: () => getMemberProfile(id),
            staleTime: 5 * 60 * 1000,
            retry: 1
        })),
        combine: results => ({
            data: results.flatMap(r =>
                r.data
                    ? [
                          {
                              memberId: r.data.data.memberId,
                              username: r.data.data.userName
                          }
                      ]
                    : []
            ),
            isLoading: results.some(r => r.isLoading)
        })
    })
}
