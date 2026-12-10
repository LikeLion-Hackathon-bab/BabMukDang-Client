import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    acceptInvitation,
    getInvitations,
    rejectInvitation,
    sendInvitation
} from '@/apis'
import {
    cancelInvitation,
    cancelInvitationGroup,
    confirmInvitationGroup,
    getInvitation,
    getInvitationGroup,
    getSentInvitations,
    sendGroupInvitation
} from '@/apis/invitation'

const noRetryOn = (codes: number[]) => (count: number, error: unknown) =>
    count < 2 &&
    !(
        error &&
        typeof error === 'object' &&
        'response' in error &&
        codes.includes(
            (error as { response?: { status?: number } }).response?.status ?? 0
        )
    )

export const useGetInvitations = () => {
    return useQuery({
        queryKey: ['invitations'],
        queryFn: getInvitations,
        // 앱으로 돌아오면 받은 초대를 새로 받는다(ST-09). 화면에 들어올 때도 늘 새로 받는다(C-SP3)
        refetchOnWindowFocus: true,
        staleTime: 0
    })
}

// 내가 보낸 초대장. 키가 ['invitations', …]라 받은 목록과 함께 무효화된다.
export const useGetSentInvitations = () => {
    return useQuery({
        queryKey: ['invitations', 'sent'],
        queryFn: getSentInvitations,
        refetchOnWindowFocus: true,
        staleTime: 0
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
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: sendInvitation,
        onSuccess,
        onError,
        // 보내는 중에 화면을 떠나도 보낸 초대장 목록은 새로 받는다
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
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

// 그룹 초대 한 건(TimeToEat #399). 답 받는 중이면 30초마다 새로 받는다(친구가 수락·거절했을 수 있다).
export const useGetInvitationGroup = (groupId: number) => {
    return useQuery({
        queryKey: ['invitations', 'group', groupId],
        queryFn: () => getInvitationGroup(groupId),
        enabled: Number.isFinite(groupId) && groupId > 0,
        retry: noRetryOn([403, 404]),
        refetchInterval: query =>
            query.state.data?.data?.status === 'OPEN' ? 30_000 : false
    })
}

export const useSendGroupInvitation = () => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({
            inviteeIds,
            message,
            key
        }: {
            inviteeIds: number[]
            message: string
            key: string
        }) => sendGroupInvitation({ inviteeIds, message }, key),
        // 보내는 중에 화면을 떠나도 보낸 초대장 목록은 새로 받는다
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
    })
}

// 지금 확정·그룹 취소. 성공·실패 모두 초대 목록과 그룹을 다시 불러온다.
export const useInvitationGroupAction = (action: 'confirm' | 'cancel') => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn:
            action === 'confirm'
                ? confirmInvitationGroup
                : cancelInvitationGroup,
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
    })
}
