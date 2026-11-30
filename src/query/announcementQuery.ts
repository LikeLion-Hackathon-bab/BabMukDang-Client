import { useMutation, useQuery } from '@tanstack/react-query'
import {
    getAnnouncements,
    postAnnouncement,
    closeAnnouncement,
    joinAnnouncement,
    subscribeAnnouncement,
    deleteAnnouncement,
    updateAnnouncement,
    cancelAnnouncement,
    getAnnouncement,
    unsubscribeAnnouncement,
    getJoinRequests,
    decideJoinRequest,
    cancelParticipation
} from '@/apis'

export const useGetAnnouncements = () => {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['announcements'],
        queryFn: getAnnouncements
    })
    return { data: data?.data, isLoading, error, refetch }
}

export const usePostAnnouncement = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: postAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useCloseAnnouncement = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: closeAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useJoinAnnouncement = (
    onSuccess: (result: Awaited<ReturnType<typeof joinAnnouncement>>) => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, isSuccess, error } = useMutation({
        mutationFn: joinAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, isSuccess, error }
}

export const useSubscribeAnnouncement = ({
    onSuccess,
    onError
}: {
    onSuccess: () => void
    onError: (error: Error) => void
}) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: subscribeAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useDeleteAnnouncement = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: deleteAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

// E2E-11 공고 수정·취소
export const useUpdateAnnouncement = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: updateAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useCancelAnnouncement = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: cancelAnnouncement,
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

// 공고 하나. id 가 없으면 부르지 않는다
export const useGetAnnouncement = (announcementId: number | undefined) =>
    useQuery({
        queryKey: ['announcement', announcementId],
        queryFn: () => getAnnouncement(announcementId as number),
        enabled: Number.isFinite(announcementId) && (announcementId ?? 0) > 0,
        select: res => res.data
    })

// E2E-12 빈자리 알림 켜기·끄기. on=true 면 구독, false 면 해제
export const useToggleSeatAlert = (
    onSuccess: (on: boolean) => void,
    onError: (error: Error, on: boolean) => void
) => {
    const { mutate, isPending } = useMutation({
        mutationFn: async ({ postId, on }: { postId: number; on: boolean }) => {
            if (on) await subscribeAnnouncement(postId)
            else await unsubscribeAnnouncement(postId)
            return on
        },
        onSuccess: on => onSuccess(on),
        onError: (error, vars) => onError(error, vars.on)
    })
    return { mutate, isPending }
}

// E2E-12 승인제 신청 철회(대기 중 신청만 있으면 서버가 신청을 거둔다)
export const useWithdrawJoinRequest = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending } = useMutation({
        mutationFn: cancelParticipation,
        onSuccess,
        onError
    })
    return { mutate, isPending }
}

// E2E-12 승인제 대기 신청 목록(작성자만). id 가 없거나 승인제가 아니면 부르지 않는다
export const useGetJoinRequests = (
    announcementId: number | undefined,
    enabled: boolean
) =>
    useQuery({
        queryKey: ['joinRequests', announcementId],
        queryFn: () => getJoinRequests(announcementId as number),
        enabled:
            enabled &&
            Number.isFinite(announcementId) &&
            (announcementId ?? 0) > 0,
        select: res => res.data ?? []
    })

export const useDecideJoinRequest = (
    onSuccess: () => void,
    onError: (error: Error) => void
) => {
    const { mutate, isPending, variables } = useMutation({
        mutationFn: decideJoinRequest,
        onSuccess,
        onError
    })
    return { mutate, isPending, variables }
}
