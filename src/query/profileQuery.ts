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
    // 화면이 읽은 버전(프로필 상세 version, preferenceRevision). 옛 서버면 undefined라 확인 없이 저장된다.
    version?: number
    preferenceRevision?: number
}

// 이름·소개 저장은 끝났고 취향 저장에서 실패했을 때 오류에 붙는 표시
export type PartialSaveError = Error & {
    profileSaved?: boolean
    savedImageUrl?: string | null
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
            version,
            preferenceRevision,
            ...profile
        }: SaveProfileVars) => {
            const imageUrl = file
                ? await uploadProfileImage(file)
                : profileImageUrl
            // 이름·소개 저장 때 취향 버전도 같이 보낸다. 다른 기기가 취향만 바꿨어도 여기서 409가 나
            // 이름만 저장되고 취향은 거절되는 반쪽 저장을 막는다.
            await updateMyProfile({
                ...profile,
                profileImageUrl: imageUrl ?? '',
                version,
                preferenceRevision
            })
            // 예전에는 겹치는 코드가 있으면 취향을 한 번 비우고 다시 저장했다(옛 서버의 중복 키 500).
            // 지금 서버(PreferenceCommandService.replace의 flush)는 같은 코드를 다시 보내도 되므로 한 번만 보낸다.
            // 두 번 보내면 취향 버전이 두 번 올라 버전 확인이 맞지 않는다.
            try {
                await postOnboardingPreference({
                    ...preferences,
                    expectedRevision: preferenceRevision
                })
            } catch (e) {
                const err = e as PartialSaveError
                err.profileSaved = true
                err.savedImageUrl = imageUrl
                throw err
            }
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
        onError: e => {
            // 저장 중간에 거절돼도 앞 단계(이름·소개)는 저장됐을 수 있으니 다시 받는다
            cache.invalidateQueries({ queryKey: ['myProfile'] })
            onError(e)
        }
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
