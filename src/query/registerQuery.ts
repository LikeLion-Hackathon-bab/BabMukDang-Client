import { presignProfile, uploadProfileS3 } from '@/apis'
import { getMyProfile } from '@/apis/profile'
import { postOnboarding, ProfileOnboardingRequest } from '@/apis/preference'
import { useAuthStore } from '@/store'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

// 프로필 사진을 presign → S3 PUT 후 CDN 주소를 돌려준다.
export const uploadProfileImage = async (file: File): Promise<string> => {
    let userId = useAuthStore.getState().userId
    if (!userId) {
        const me = await getMyProfile()
        userId = String(me.data.memberId)
    }
    const { putUrl, cdnUrl } = await presignProfile(userId, file)
    await uploadProfileS3({ putUrl, file })
    return cdnUrl
}

type OnboardingVars = Omit<ProfileOnboardingRequest, 'profileImageUrl'> & {
    file: File | null
}

// 온보딩 마지막 단계에서 이름·사진·선호·알레르기를 Spring POST /api/v1/onboarding으로 저장한다.
export const useSubmitOnboarding = (
    onSuccess: (result: { prefsSkipped: boolean }) => void | Promise<void>,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    const setProfile = useAuthStore(state => state.setProfile)
    const setUsername = useAuthStore(state => state.setUsername)
    const { mutate, isPending, error } = useMutation({
        mutationFn: async ({ file, ...request }: OnboardingVars) => {
            const profileImageUrl = file
                ? await uploadProfileImage(file)
                : undefined
            try {
                await postOnboarding({ ...request, profileImageUrl })
                return { ...request, profileImageUrl, prefsSkipped: false }
            } catch (e) {
                // food_code 테이블에 선택지 코드가 없으면 Spring이 404 CODE_NOT_FOUND를 준다
                // (spring.patch의 시드 전). 이름·사진은 저장하고 취향은 비워 둔다.
                if (!isAxiosError(e) || e.response?.status !== 404) throw e
                await postOnboarding({
                    userName: request.userName,
                    bio: request.bio,
                    profileImageUrl,
                    likedCodes: [],
                    dislikedCodes: [],
                    allergyCodes: []
                })
                return { ...request, profileImageUrl, prefsSkipped: true }
            }
        },
        onSuccess: saved => {
            const prev = useAuthStore.getState().profile
            setUsername(saved.userName)
            setProfile({
                ...prev,
                userName: saved.userName,
                profileImageUrl: saved.profileImageUrl ?? prev.profileImageUrl
            })
            cache.invalidateQueries({ queryKey: ['myProfile'] })
            cache.invalidateQueries({ queryKey: ['myProfileDetail'] })
            onSuccess({ prefsSkipped: saved.prefsSkipped })
        },
        onError
    })

    return { mutate, isPending, error }
}
