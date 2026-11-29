import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getMarketingAgreement,
    getNotificationSettings,
    updateMarketingAgreement,
    updateNotificationSettings,
    type AgreementItem,
    type NotificationSettings,
    type NotificationSettingsPatch
} from '@/apis/notificationSettings'

const SETTINGS_KEY = ['notificationSettings']
const MARKETING_KEY = ['agreements', 'MARKETING']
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

// 약관 동의 API가 없는 서버(404)면 광고 항목을 숨긴다. 다시 묻지 않는다.
export const useMarketingAgreement = () =>
    useQuery({
        queryKey: MARKETING_KEY,
        queryFn: getMarketingAgreement,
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
        }) => updateMarketingAgreement(version, agreed),
        onSuccess: (item, { agreed }) => {
            cache.setQueryData(MARKETING_KEY, item)
            onSuccess(item, agreed)
        },
        onError: () => {
            cache.invalidateQueries({ queryKey: MARKETING_KEY })
            onError()
        }
    })
}
