import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    acceptInvitation,
    getInvitations,
    rejectInvitation,
    sendInvitation
} from '@/apis'
import {
    cancelInvitation,
    getInvitation,
    getSentInvitations
} from '@/apis/invitation'

export const useGetInvitations = () => {
    return useQuery({
        queryKey: ['invitations'],
        queryFn: getInvitations
    })
}

// 내가 보낸 초대장. 키가 ['invitations', …]라 받은 목록과 함께 무효화된다.
export const useGetSentInvitations = () => {
    return useQuery({
        queryKey: ['invitations', 'sent'],
        queryFn: getSentInvitations
    })
}

// 초대장 한 건(받은 것·보낸 것 모두). 404는 다시 해도 같아서 재시도하지 않는다.
export const useGetInvitation = (invitationId: number) => {
    return useQuery({
        queryKey: ['invitations', 'detail', invitationId],
        queryFn: () => getInvitation(invitationId),
        enabled: Number.isFinite(invitationId) && invitationId > 0,
        retry: (count, error) =>
            count < 2 &&
            !(
                error &&
                typeof error === 'object' &&
                'response' in error &&
                [403, 404].includes(
                    (error as { response?: { status?: number } }).response
                        ?.status ?? 0
                )
            )
    })
}

// 보낸 초대 취소. 성공·실패 모두 목록을 다시 불러온다(그 사이 수락·만료됐을 수 있다).
export const useCancelInvitation = ({
    onSuccess,
    onError
}: {
    onSuccess?: () => void
    onError?: (error: Error) => void
} = {}) => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: cancelInvitation,
        onSuccess,
        onError,
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
    })
}

export const useSendInvitation = ({
    onSuccess,
    onError
}: {
    onSuccess: () => void
    onError: () => void
}) => {
    return useMutation({
        mutationFn: sendInvitation,
        onSuccess,
        onError
    })
}

export const useAcceptInvitation = ({
    onSuccess,
    onError
}: {
    onSuccess: () => void
    onError: (error: Error) => void
}) => {
    return useMutation({
        mutationFn: acceptInvitation,
        onSuccess,
        onError
    })
}

export const useRejectInvitation = ({
    onSuccess,
    onError
}: {
    onSuccess: () => void
    onError: (error: Error) => void
}) => {
    return useMutation({
        mutationFn: rejectInvitation,
        onSuccess,
        onError
    })
}
