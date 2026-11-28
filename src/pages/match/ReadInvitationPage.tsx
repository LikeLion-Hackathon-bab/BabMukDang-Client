import { InvitationCard } from '@/components'
import { CardBobGraphic } from '@/assets/graphics'
import { useHeader } from '@/hooks'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import {
    useAcceptInvitation,
    useGetInvitations,
    useRejectInvitation
} from '@/query/invitationQuery'

export function ReadInvitationPage() {
    const { setTitle, resetHeader } = useHeader()
    const { invitationId } = useParams()
    const [error, setError] = useState('')
    const navigate = useNavigate()
    // 단건 조회 API가 없어 받은 초대장 목록에서 찾는다.
    const { data: invitations, isLoading } = useGetInvitations()
    const invitation = invitations?.data?.find(
        item => item.invitationId === Number(invitationId)
    )
    const queryClient = useQueryClient()
    // 같은 프레임 안의 연타는 isPending이 반영되기 전에 들어오므로 ref로 한 번 더 막는다.
    const submittingRef = useRef(false)
    // 성공하면 화면을 떠나므로 잠금은 실패했을 때만 푼다.
    const unlock = () => {
        submittingRef.current = false
    }
    const onDone = (path: string) => () => {
        // 받은 초대장 목록·알림함이 처리된 초대장을 계속 보여 주지 않게 한다.
        queryClient.invalidateQueries({ queryKey: ['invitations'] })
        navigate(path)
    }
    const onFail = () => setError('처리하지 못했어요. 다시 시도해 주세요.')
    const { mutate: acceptInvitation, isPending: isAccepting } =
        useAcceptInvitation({ onSuccess: onDone('/noti'), onError: onFail })
    const { mutate: rejectInvitation, isPending: isRejecting } =
        useRejectInvitation({
            onSuccess: onDone('/matching?tab=invitation'),
            onError: onFail
        })
    const isPending = isAccepting || isRejecting
    const canRespond = !!invitation && !isPending
    const respond = (action: typeof acceptInvitation) => {
        if (!invitation || submittingRef.current || isPending) return
        submittingRef.current = true
        setError('')
        action(invitation.invitationId, { onError: unlock })
    }
    useEffect(() => {
        setTitle('초대장')
        return () => {
            resetHeader()
        }
    }, [])
    return (
        <div className="flex h-full w-full flex-col justify-center gap-18">
            {error && <p role="alert">{error}</p>}
            {!isLoading && !invitation && (
                <p role="alert">초대장을 찾을 수 없어요.</p>
            )}
            <InvitationCard
                Graphic={<CardBobGraphic />}
                editText={invitation?.message ?? ''}
                bgColor="bg-gradient-to-b to-[#FF5E27] from-[#FFA484]"
                from={invitation?.inviterName ?? ''}
            />
            <div
                className="flex flex-row gap-10"
                aria-busy={isPending}>
                <AcceptButton
                    text={isAccepting ? '수락하는 중…' : '수락하기'}
                    disabled={!canRespond}
                    onClick={() => respond(acceptInvitation)}
                />
                <RejectButton
                    text={isRejecting ? '거절하는 중…' : '거절하기'}
                    disabled={!canRespond}
                    onClick={() => respond(rejectInvitation)}
                />
            </div>
        </div>
    )
}

const AcceptButton = ({
    text,
    disabled,
    onClick
}: {
    text: string
    disabled: boolean
    onClick: () => void
}) => {
    return (
        <button
            type="button"
            disabled={disabled}
            className={`rounded-12 bg-primary-100 flex w-full items-center justify-center py-14 disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={onClick}>
            <span className="text-title2-semibold text-primary-500">
                {text}
            </span>
        </button>
    )
}

const RejectButton = ({
    text,
    disabled,
    onClick
}: {
    text: string
    disabled: boolean
    onClick: () => void
}) => {
    return (
        <button
            type="button"
            disabled={disabled}
            className={`rounded-12 bg-gray-2 flex w-full items-center justify-center py-14 disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={onClick}>
            <span className="text-title2-semibold text-gray-4">{text}</span>
        </button>
    )
}
