import { presignProfile, uploadProfileS3 } from '@/apis'
import { compressImage } from '@/lib/compressImage'
import {
    getPreferenceMeta,
    getPreferenceSummary,
    postOnboarding,
    ProfileOnboardingRequest
} from '@/apis/preference'
import { hasOnboarded } from '@/lib/onboardingGuard'
import { useAuthStore } from '@/store'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

// 프로필 사진을 presign → S3 PUT 후 CDN 주소를 돌려준다.
// 프로필은 작게 보이므로 긴 변 800px로 줄인다(P01).
export const PROFILE_MAX_EDGE = 800

export const uploadProfileImage = async (picked: File): Promise<string> => {
    // 사용자는 Socket 이 access token 으로 정한다(본문 userId 없음). 줄인 뒤에도 10MB를 넘으면 UploadTooLargeError.
    const file = await compressImage(picked, { maxEdge: PROFILE_MAX_EDGE })
    const { putUrl, cdnUrl } = await presignProfile(file)
    await uploadProfileS3({ putUrl, file })
    return cdnUrl
}

export const ONBOARDING_STATUS_KEY = ['onboardingStatus']

// 가입 입력을 저장한 적이 있는 회원인지. Layout 이 가입 전 회원을 /onboarding 으로 보낼 때 쓴다.
// 한 번 마친 회원은 다시 묻지 않는다. 계정을 바꾸면 화면을 새로 받으므로 값이 남지 않는다.
export const useOnboardingStatus = (enabled: boolean) =>
    useQuery({
        queryKey: ONBOARDING_STATUS_KEY,
        queryFn: async () => {
            const meta = await getPreferenceMeta()
            if (hasOnboarded(meta)) return true
            return hasOnboarded(meta, await getPreferenceSummary())
        },
        enabled,
        staleTime: Infinity
    })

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
            // 사진을 새로 고르지 않았으면 서버가 가입 때 받은 카카오 사진을 그대로 둔다.
            const kept = cache.getQueryData<{
                data?: { profileImageUrl?: string | null }
            }>(['myProfile'])?.data?.profileImageUrl
            setUsername(saved.userName)
            setProfile({
                ...prev,
                userName: saved.userName,
                profileImageUrl:
                    saved.profileImageUrl ?? kept ?? prev.profileImageUrl
            })
            cache.invalidateQueries({ queryKey: ['myProfile'] })
            cache.invalidateQueries({ queryKey: ['myProfileDetail'] })
            // 가입 완료 표시(ONBOARDING_STATUS_KEY)는 알레르기 화면이 내려갈 때 남긴다(A-03).
            // 여기서 바로 바꾸면 완료 화면 조각을 받는 동안 남아 있는 알레르기 화면에서 가입 단계 가드가 홈으로 보낸다.
            onSuccess({ prefsSkipped: saved.prefsSkipped })
        },
        onError
    })

    return { mutate, isPending, error }
}
