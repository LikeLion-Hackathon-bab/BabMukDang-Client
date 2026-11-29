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
    getAnnouncement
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
    onSuccess: () => void,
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
