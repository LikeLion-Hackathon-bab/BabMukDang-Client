import { InvitationCard } from '@/components'
import { CardBobGraphic } from '@/assets/graphics'
import { useHeader } from '@/hooks'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import {
    useAcceptInvitation,
    useGetInvitations,
    useRejectInvitation
} from '@/query/invitationQuery'

const HANDLED_MESSAGE = '이미 처리됐거나 취소된 초대장이에요.'
// 초대를 받은 뒤 친구를 끊은 경우. 수락은 안 되고 거절만 된다(TimeToEat#324)
const NO_LONGER_FRIEND_MESSAGE =
    '친구가 아니어서 이 초대를 수락할 수 없어요. 거절만 할 수 있어요.'

export function ReadInvitationPage() {
    const { setTitle, resetHeader } = useHeader()
    const { invitationId } = useParams()
    const [error, setError] = useState('')
    const navigate = useNavigate()
    // 단건 조회 API가 없어 받은 초대장 목록에서 찾는다.
    const {
        data: invitations,
        isLoading,
        isError: loadFailed,
        refetch
    } = useGetInvitations()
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
    // 취소됐거나 이미 처리한 초대장은 다시 해도 안 되므로 따로 알린다(CE-16).
    const onFail = (action: '수락' | '거절') => (e: unknown) => {
        const { status, code } = apiErrorOf(e)
        setError(
            code === 'INVITATION_NO_LONGER_FRIEND'
                ? NO_LONGER_FRIEND_MESSAGE
                : status === 404 || status === 409
                  ? HANDLED_MESSAGE
                  : `${action}하지 못했어요. 잠시 후 다시 시도해 주세요.`
        )
        if (status === 404 || status === 409)
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
    }
    const { mutate: acceptInvitation, isPending: isAccepting } =
        useAcceptInvitation({
            onSuccess: onDone('/noti'),
            onError: onFail('수락')
        })
    const { mutate: rejectInvitation, isPending: isRejecting } =
        useRejectInvitation({
            onSuccess: onDone('/matching?tab=invitation'),
            onError: onFail('거절')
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
            {error && error !== HANDLED_MESSAGE && <p role="alert">{error}</p>}
            {isLoading && <LoadingText text="초대장을 불러오는 중…" />}
            {loadFailed && !invitation && (
                <LoadError
                    text="초대장을 불러오지 못했어요."
                    onRetry={() => refetch()}
                />
            )}
            {/* 취소·처리된 초대장: 수락·거절이 404·409로 실패했을 때도 목록으로 갈 길을 준다 */}
            {!isLoading &&
                !loadFailed &&
                (!invitation || error === HANDLED_MESSAGE) && (
                    <div className="flex flex-col items-center gap-8">
                        <p role="alert">{HANDLED_MESSAGE}</p>
                        <Link
                            to="/matching?tab=invitation"
                            className="text-body2-semibold min-h-44 underline">
                            초대장 목록으로
                        </Link>
                    </div>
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
