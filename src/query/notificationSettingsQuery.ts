import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getNotificationSettings,
    updateNotificationSettings,
    type NotificationSettings,
    type NotificationSettingsPatch
} from '@/apis/notificationSettings'
import {
    getMyAgreements,
    postAgreements,
    type AgreementItem,
    type AgreementStatus
} from '@/apis/terms'
import { MY_AGREEMENTS_KEY } from './termsQuery'

const SETTINGS_KEY = ['notificationSettings']
const UPDATE_KEY = ['updateNotificationSettings']

export const useNotificationSettings = () =>
    useQuery({ queryKey: SETTINGS_KEY, queryFn: getNotificationSettings })

// 스위치는 누르자마자 바뀌어 보이게 하고, 저장이 실패하면 서버 값으로 다시 맞춘다.
// 여러 번 빠르게 누르면 마지막 저장이 끝난 뒤에만 서버 값을 다시 받는다(중간 응답이 뒤 스위치를 덮지 않게).
export const useUpdateNotificationSettings = (onError: () => void) => {
    const cache = useQueryClient()
    return useMutation({
        mutationKey: UPDATE_KEY,
        mutationFn: (patch: NotificationSettingsPatch) =>
            updateNotificationSettings(patch),
        onMutate: async patch => {
            await cache.cancelQueries({ queryKey: SETTINGS_KEY })
            const before =
                cache.getQueryData<NotificationSettings>(SETTINGS_KEY)
            if (before)
                cache.setQueryData<NotificationSettings>(SETTINGS_KEY, {
                    ...before,
                    ...patch
                })
            return { before }
        },
        onError: (_e, _patch, ctx) => {
            // 다른 저장이 아직 진행 중이면 그 변경까지 지우지 않게, 혼자일 때만 바로 되돌린다
            if (
                ctx?.before &&
                cache.isMutating({ mutationKey: UPDATE_KEY }) === 1
            )
                cache.setQueryData(SETTINGS_KEY, ctx.before)
            onError()
        },
        onSettled: () => {
            if (cache.isMutating({ mutationKey: UPDATE_KEY }) === 1)
                cache.invalidateQueries({ queryKey: SETTINGS_KEY })
        }
    })
}

const marketingOf = (status: AgreementStatus | undefined) =>
    status?.items?.find(item => item.type === 'MARKETING') ?? null

// 광고 동의는 약관 화면과 같은 캐시(MY_AGREEMENTS_KEY)에서 MARKETING 항목만 골라 쓴다.
// 이 화면은 staleTime 0 이라 들어올 때마다 새로 받는다(전역 기본값 30초와 다름, C-SP3). 약관 화면은 Infinity 그대로.
// 약관 동의 API가 없는 서버(404)면 광고 항목을 숨긴다. 다시 묻지 않는다.
export const useMarketingAgreement = () =>
    useQuery({
        queryKey: MY_AGREEMENTS_KEY,
        queryFn: getMyAgreements,
        select: marketingOf,
        staleTime: 0,
        retry: false
    })

export const useUpdateMarketingAgreement = (
    onSuccess: (item: AgreementItem | null, agreed: boolean) => void,
    onError: () => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: ({
            version,
            agreed
        }: {
            version: string
            agreed: boolean
        }) => postAgreements([{ type: 'MARKETING', version, agreed }]),
        // 들어올 때 시작한 다시 받기가 저장 뒤에 끝나 옛 값으로 덮지 않게 멈춘다
        onMutate: () => cache.cancelQueries({ queryKey: MY_AGREEMENTS_KEY }),
        onSuccess: (status, { agreed }) => {
            // 서버가 돌려준 전체 동의 상태로 캐시를 바꾼다. 약관 화면도 같은 값을 본다.
            cache.setQueryData(MY_AGREEMENTS_KEY, status)
            onSuccess(marketingOf(status), agreed)
        },
        onError: () => {
            cache.invalidateQueries({ queryKey: MY_AGREEMENTS_KEY })
            onError()
        }
    })
}
