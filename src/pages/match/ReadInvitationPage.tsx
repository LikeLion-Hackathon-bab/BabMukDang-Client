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
    useCancelInvitation,
    useGetInvitation,
    useRejectInvitation
} from '@/query/invitationQuery'
import {
    closedReason,
    deadlineText,
    effectiveStatus
} from '@/components/features/matching/invitation/invitationStatus'

const HANDLED_MESSAGE = '이미 처리됐거나 취소된 초대장이에요.'
const NOT_FOUND_MESSAGE = '초대장을 찾을 수 없어요.'
// 왜 없는지와 다음 할 일을 함께 알린다(C-UX4). 취소·만료된 초대장은 상태와 함께 와서
// 여기 오지 않는다. 404·403 은 내가 보내거나 받은 초대장이 아니거나 없는 번호일 때다
const NOT_FOUND_HINT = '나에게 온 초대장이 아니거나 주소가 잘못됐을 수 있어요.'
// 초대를 받은 뒤 친구를 끊은 경우. 수락은 안 되고 거절만 된다(TimeToEat#324)
const NO_LONGER_FRIEND_MESSAGE =
    '친구가 아니어서 이 초대를 수락할 수 없어요. 거절만 할 수 있어요.'
// 그룹 초대를 먼저 수락한 사람과 수락할 수 없는 관계인 경우. 이유는 말하지 않는다(TimeToEat 그룹 초대 차단)
const GROUP_UNAVAILABLE_MESSAGE =
    '이 그룹 초대는 수락할 수 없어요. 거절만 할 수 있어요.'

export function ReadInvitationPage() {
    const { setTitle, resetHeader } = useHeader()
    const { invitationId } = useParams()
    const id = Number(invitationId)
    // 다시 해 볼 수 있는 실패(네트워크 등)
    const [error, setError] = useState('')
    // 다시 해도 안 되는 실패(취소·만료·이미 처리됨). 서버 문구가 있으면 그것을 쓴다
    const [closedError, setClosedError] = useState('')
    const navigate = useNavigate()
    // 초대장 한 건(TimeToEat #344). 받은 것·보낸 것 모두, 취소·만료된 것도 상태와 함께 온다.
    const {
        data,
        isLoading,
        isError: loadFailed,
        error: loadError,
        refetch
    } = useGetInvitation(id)
    const invitation = data?.data
    // 열어 둔 사이 마감이 지나면 버튼을 끄고 안내를 바꾼다(30초마다 다시 본다)
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 30_000)
        return () => window.clearInterval(timer)
    }, [])
    const notFound =
        !Number.isFinite(id) ||
        id <= 0 ||
        [403, 404].includes(apiErrorOf(loadError).status ?? 0)
    const status = invitation
        ? effectiveStatus(invitation.status, invitation.expiresAt, now)
        : undefined
    const isReceived = invitation?.role === 'RECEIVED'
    const open = status === 'PENDING'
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
    // 취소·만료됐거나 이미 처리한 초대장은 다시 해도 안 되므로 서버 문구로 알리고 상태를 다시 읽는다(CE-16).
    const onFail = (action: '수락' | '거절' | '취소') => (e: unknown) => {
        const { status, message, code } = apiErrorOf(e)
        // 초대를 받은 뒤 친구를 끊은 경우: 거절은 아직 되므로 닫지 않는다(TimeToEat#324)
        if (code === 'INVITATION_NO_LONGER_FRIEND') {
            setError(NO_LONGER_FRIEND_MESSAGE)
            return
        }
        if (code === 'INVITATION_GROUP_UNAVAILABLE') {
            setError(GROUP_UNAVAILABLE_MESSAGE)
            return
        }
        const handled = status === 404 || status === 409 || status === 403
        if (handled) {
            setClosedError(
                code?.startsWith('INVITATION_') && message
                    ? message
                    : HANDLED_MESSAGE
            )
            queryClient.invalidateQueries({ queryKey: ['invitations'] })
        } else setError(`${action}하지 못했어요. 잠시 후 다시 시도해 주세요.`)
    }
    // 그룹 초대(TimeToEat #399)는 수락해도 바로 대기실이 열리지 않는다. 그룹 화면에서 확정을 기다린다.
    const groupPath = invitation?.groupId
        ? `/invitation-group/${invitation.groupId}`
        : null
    const { mutate: acceptInvitation, isPending: isAccepting } =
        useAcceptInvitation({
            onSuccess: () => onDone(groupPath ?? '/noti')(),
            onError: onFail('수락')
        })
    const { mutate: rejectInvitation, isPending: isRejecting } =
        useRejectInvitation({
            onSuccess: onDone('/matching?tab=invitation'),
            onError: onFail('거절')
        })
    const { mutate: cancelInvitation, isPending: isCancelling } =
        useCancelInvitation({
            onSuccess: onDone('/matching?tab=invitation'),
            onError: onFail('취소')
        })
    const isPending = isAccepting || isRejecting || isCancelling
    const canRespond = !!invitation && open && !isPending
    const respond = (
        action: (id: number, o: { onError: () => void }) => void
    ) => {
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
    // 답할 수 없는 초대장의 안내(취소·만료·처리됨). 서버 오류 문구가 있으면 그것을 쓴다.
    const closedText =
        closedError ||
        (invitation && status && !open
            ? closedReason(status, invitation.role)
            : '')
    return (
        <div className="flex h-full w-full flex-col justify-center gap-18">
            {error && !closedText && <p role="alert">{error}</p>}
            {isLoading && <LoadingText text="초대장을 불러오는 중…" />}
            {!isLoading && notFound && (
                <div className="flex flex-col items-center gap-8">
                    <p role="alert">{NOT_FOUND_MESSAGE}</p>
                    <p className="text-body2-medium text-gray-6 px-20 text-center break-keep">
                        {NOT_FOUND_HINT}
                    </p>
                    <Link
                        to="/matching?tab=invitation"
                        className="text-body2-semibold min-h-44 underline">
                        초대장 목록으로
                    </Link>
                </div>
            )}
            {loadFailed && !notFound && !invitation && (
                <LoadError
                    text="초대장을 불러오지 못했어요."
                    onRetry={() => refetch()}
                />
            )}
            {/* 취소·만료·처리된 초대장: 수락·거절이 실패했을 때도 목록으로 갈 길을 준다 */}
            {closedText && (
                <div className="flex flex-col items-center gap-8">
                    <p role="alert">{closedText}</p>
                    {/* 내가 보낸 초대를 친구가 수락했으면 대기실·밥약으로 바로 간다 */}
                    {invitation?.role === 'SENT' && status === 'APPROVED' && (
                        <Link
                            to={
                                invitation.hasMeeting
                                    ? '/meeting'
                                    : (groupPath ??
                                      `/invitation/waiting/${invitation.invitationId}`)
                            }
                            className="text-body2-semibold text-primary-700 min-h-44 underline">
                            {invitation.hasMeeting
                                ? '밥약 보기'
                                : groupPath
                                  ? '그룹 초대 보기'
                                  : '대기실 가기'}
                        </Link>
                    )}
                    {groupPath && invitation?.role === 'RECEIVED' && (
                        <Link
                            to={groupPath}
                            className="text-body2-semibold text-primary-700 min-h-44 underline">
                            그룹 초대 보기
                        </Link>
                    )}
                    <Link
                        to="/matching?tab=invitation"
                        className="text-body2-semibold min-h-44 underline">
                        초대장 목록으로
                    </Link>
                </div>
            )}
            {/* 불러오는 중이거나 없는 초대장이면 빈 카드("from.")를 그리지 않는다(C-UX4) */}
            {invitation && (
                <InvitationCard
                    Graphic={<CardBobGraphic />}
                    editText={invitation.message ?? ''}
                    bgColor="bg-gradient-to-b to-[#FF5E27] from-[#FFA484]"
                    from={invitation.inviterName ?? ''}
                />
            )}
            {groupPath && open && !closedText && (
                <p className="text-caption-medium text-gray-6 text-center break-keep">
                    여러 친구에게 함께 보낸 그룹 초대예요. 보낸 친구가 확정하면
                    수락한 친구끼리 대기실이 열려요.{' '}
                    <Link
                        to={groupPath}
                        className="text-primary-700 underline">
                        함께 받은 친구 보기
                    </Link>
                </p>
            )}
            {invitation && open && !closedText && (
                <p className="text-caption-medium text-gray-6 text-center">
                    {isReceived
                        ? `${deadlineText(invitation.expiresAt)} 답할 수 있어요.`
                        : `${invitation.inviteeName}님이 ${deadlineText(invitation.expiresAt)} 답할 수 있어요.`}
                </p>
            )}
            {invitation && !isReceived ? (
                // 내가 보낸 초대장: 대기 중이면 취소만 할 수 있다
                open &&
                !closedText && (
                    <RejectButton
                        text={isCancelling ? '취소하는 중…' : '초대 취소하기'}
                        disabled={!canRespond}
                        onClick={() => respond(cancelInvitation)}
                    />
                )
            ) : invitation ? (
                <div
                    className="flex flex-row gap-10"
                    aria-busy={isPending}>
                    <AcceptButton
                        text={isAccepting ? '수락하는 중…' : '수락하기'}
                        disabled={!canRespond || !!closedText}
                        onClick={() => respond(acceptInvitation)}
                    />
                    <RejectButton
                        text={isRejecting ? '거절하는 중…' : '거절하기'}
                        disabled={!canRespond || !!closedText}
                        onClick={() => respond(rejectInvitation)}
                    />
                </div>
            ) : null}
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
            <span className="text-title2-semibold text-primary-700">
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
