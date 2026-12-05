import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ProfileDefaultIcon } from '@/assets/icons'
import { BaseModal, type BaseModalChildrenProps } from '@/components/modals'
import { useHeader } from '@/hooks'
import { client } from '@/apis/client'
import { enterRoomPath, type InvitationGroupResponse } from '@/apis/invitation'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import {
    useGetInvitationGroup,
    useInvitationGroupAction
} from '@/query/invitationQuery'
import {
    STATUS_LABEL,
    deadlineText,
    effectiveStatus,
    remainingText
} from '@/components/features/matching/invitation/invitationStatus'
import { buttonClass } from '@/components/shared/buttonStyle'

// 서버(#399) 거절 사유는 해요체다. 403·404·409 만 그대로 보인다.
const SHOWN_STATUS = [403, 404, 409]

const CLOSED_TEXT: Record<string, string> = {
    CANCELLED: '보낸 친구가 취소한 그룹 초대예요.',
    NO_ACCEPT: '수락한 친구가 없어서 끝난 그룹 초대예요.',
    DISSOLVED: '대기실이 해산된 그룹 초대예요.'
}

// 마감 전에 확정되면 서버가 남은 대기 초대를 EXPIRED 로 닫는다. '기한이 지났어요'로 보이면 틀린 말이라 바꾼다.
export function memberLabel(
    shown: keyof typeof STATUS_LABEL,
    group: Pick<InvitationGroupResponse, 'status' | 'deadlinePassed'>
) {
    if (shown === 'EXPIRED' && group.status !== 'OPEN' && !group.deadlinePassed)
        return '답하기 전에 확정됐어요'
    // 확정 뒤 취소된 수락은 그 친구가 대기실·약속에서 빠진 것이다(TimeToEat #441)
    if (shown === 'CANCELLED' && group.status === 'CONFIRMED') return '빠졌어요'
    return STATUS_LABEL[shown]
}

// 그룹 초대(TimeToEat #399) 한 건. 함께 받은 친구와 답, 마감, 확정 상태를 보여 준다.
// 보낸 사람: 지금 확정·그룹 취소. 확정 뒤: 명단에 있으면 대기실 가기, 약속이 정해졌으면 밥약 보기.
export function GroupInvitationPage() {
    const { setTitle, resetHeader } = useHeader()
    const { groupId } = useParams()
    const id = Number(groupId)
    const navigate = useNavigate()
    const { data, isLoading, error, refetch } = useGetInvitationGroup(id)
    const group = data?.data
    const [now, setNow] = useState(() => new Date())
    const [notice, setNotice] = useState('')
    const [entering, setEntering] = useState(false)
    const [asking, setAsking] = useState(false)
    const busy = useRef(false)
    const confirm = useInvitationGroupAction('confirm')
    const cancel = useInvitationGroupAction('cancel')
    useEffect(() => {
        setTitle('그룹 초대')
        const timer = window.setInterval(() => setNow(new Date()), 30_000)
        return () => {
            window.clearInterval(timer)
            resetHeader()
        }
    }, [])
    const notFound =
        !Number.isFinite(id) ||
        id <= 0 ||
        [403, 404].includes(apiErrorOf(error).status ?? 0)

    const run = (action: typeof confirm, done: string, failed: string) => {
        if (!group || busy.current || action.isPending) return
        busy.current = true
        setNotice('')
        action.mutate(group.groupId, {
            onSuccess: () => setNotice(done),
            onError: e => {
                const { status, message } = apiErrorOf(e)
                setNotice(
                    (status && SHOWN_STATUS.includes(status) && message) ||
                        failed
                )
            },
            onSettled: () => {
                busy.current = false
            }
        })
    }

    // 대기실은 입장 API 를 먼저 불러야 열린다(알림·알림함과 같은 순서)
    const enter = async (g: InvitationGroupResponse) => {
        if (busy.current) return
        busy.current = true
        setEntering(true)
        setNotice('')
        try {
            await client.post(
                `${import.meta.env.VITE_BASE_API_URL}/${enterRoomPath('invitation', g.roomId)}`
            )
            navigate(`/invitation/waiting/${g.roomId}`)
        } catch (e) {
            const { status, message } = apiErrorOf(e)
            setNotice(
                (status && SHOWN_STATUS.includes(status) && message) ||
                    '대기실을 열지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
            refetch()
        } finally {
            busy.current = false
            setEntering(false)
        }
    }

    if (isLoading) return <LoadingText text="그룹 초대를 불러오는 중…" />
    if (notFound)
        return (
            <div className="flex flex-col items-center gap-8 pt-100">
                <p role="alert">없는 그룹 초대예요.</p>
                <Link
                    to="/matching?tab=invitation"
                    className="text-body2-semibold min-h-44 underline">
                    초대장 목록으로
                </Link>
            </div>
        )
    if (!group)
        return (
            <LoadError
                text="그룹 초대를 불러오지 못했어요."
                onRetry={() => refetch()}
            />
        )

    const sender = group.role === 'SENT'
    const members = group.members.map(m => ({
        ...m,
        shown: effectiveStatus(m.status, group.expiresAt, now)
    }))
    const accepted = members.filter(m => m.shown === 'APPROVED').length
    const waiting = members.filter(m => m.shown === 'PENDING').length
    const mine = members.find(m => m.invitationId === group.myInvitationId)
    const inRoster = sender || mine?.shown === 'APPROVED'
    const open = group.status === 'OPEN'
    const pending = confirm.isPending || cancel.isPending

    return (
        <div className="flex h-full w-full flex-col gap-20 px-20 pt-20 pb-40">
            <section
                aria-labelledby="group-title"
                className="rounded-12 shadow-drop-1 flex flex-col gap-8 bg-white p-16">
                <h1
                    id="group-title"
                    className="text-title2-bold text-gray-8 break-keep">
                    {sender
                        ? `친구 ${members.length}명에게 보낸 그룹 초대`
                        : `${group.inviterName ?? '친구'}님의 그룹 초대`}
                </h1>
                {group.message && (
                    <p className="text-body2-medium text-gray-6 break-keep">
                        “{group.message}”
                    </p>
                )}
                <p
                    role="status"
                    className="text-caption-medium text-primary-700 break-keep">
                    {open && !group.deadlinePassed
                        ? `${deadlineText(group.expiresAt)} 답을 받아요 · ${remainingText(group.expiresAt, now)} · 수락 ${accepted}명, 대기 ${waiting}명`
                        : open
                          ? '응답 기한이 지나 곧 확정돼요.'
                          : group.status === 'CONFIRMED'
                            ? group.hasMeeting
                                ? group.meetingCancelled
                                    ? '정해진 약속이 취소됐어요.'
                                    : '약속이 정해졌어요.'
                                : !inRoster
                                  ? '확정됐어요. 수락하지 않아서 이번 대기실에는 들어가지 않아요.'
                                  : `확정됐어요. 수락한 친구 ${accepted}명과 대기실에서 약속을 정해요.`
                            : (CLOSED_TEXT[group.closeReason ?? ''] ??
                              '끝난 그룹 초대예요.')}
                </p>
            </section>

            <section
                aria-labelledby="group-members"
                className="rounded-12 shadow-drop-1 flex flex-col gap-12 bg-white p-16">
                <h2
                    id="group-members"
                    className="text-body1-semibold text-gray-8">
                    함께 초대받은 친구
                </h2>
                <ul className="flex flex-col gap-12">
                    {members.map(m => (
                        <li
                            key={m.invitationId}
                            className="flex flex-row items-center gap-12">
                            <ProfileDefaultIcon
                                className="size-40 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="text-body2-semibold text-gray-8 min-w-0 flex-1 truncate">
                                {m.name}
                                {m.invitationId === group.myInvitationId &&
                                    ' (나)'}
                            </span>
                            <span
                                className={`text-caption-medium shrink-0 ${m.shown === 'APPROVED' ? 'text-primary-700' : 'text-gray-6'}`}>
                                {memberLabel(m.shown, group)}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>

            {notice && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-7 text-center break-keep">
                    {notice}
                </p>
            )}

            <div className="flex flex-col gap-10">
                {/* 받은 사람: 아직 답하지 않았으면 초대장으로 */}
                {!sender && open && mine?.shown === 'PENDING' && (
                    <Link
                        to={`/read-invitation/${mine.invitationId}`}
                        className="rounded-12 bg-primary-100 text-title2-semibold text-primary-700 flex min-h-48 items-center justify-center">
                        초대장 열고 답하기
                    </Link>
                )}
                {!sender && open && mine?.shown === 'APPROVED' && (
                    <p className="text-caption-medium text-gray-6 text-center break-keep">
                        수락했어요. 보낸 친구가 확정하면 대기실이 열려요.
                    </p>
                )}
                {sender && open && (
                    <>
                        <button
                            type="button"
                            disabled={pending || accepted === 0}
                            onClick={() =>
                                run(
                                    confirm,
                                    '확정했어요. 대기실에서 약속을 정해 보세요.',
                                    '확정하지 못했어요. 잠시 후 다시 시도해 주세요.'
                                )
                            }
                            className={buttonClass({
                                color: 'primary',
                                size: 'lg',
                                // 확정 중에는 색을 두고, 받은 사람이 없거나 취소가 도는 중이면 회색
                                off:
                                    !confirm.isPending &&
                                    (pending || accepted === 0)
                            })}>
                            {confirm.isPending
                                ? '확정하는 중…'
                                : `수락한 ${accepted}명으로 지금 확정하기`}
                        </button>
                        {accepted === 0 && (
                            <p className="text-caption-medium text-gray-6 text-center">
                                한 명 이상 수락하면 확정할 수 있어요.
                            </p>
                        )}
                    </>
                )}
                {group.status === 'CONFIRMED' &&
                    inRoster &&
                    (group.hasMeeting ? (
                        <Link
                            to="/meeting"
                            className="rounded-12 bg-primary-100 text-title2-semibold text-primary-500 flex min-h-48 items-center justify-center">
                            밥약 보기
                        </Link>
                    ) : (
                        <button
                            type="button"
                            disabled={entering}
                            onClick={() => enter(group)}
                            className={buttonClass({
                                color: 'primary',
                                size: 'lg'
                            })}>
                            {entering ? '대기실 여는 중…' : '대기실 가기'}
                        </button>
                    ))}
                {sender && group.status !== 'CLOSED' && !group.hasMeeting && (
                    <button
                        type="button"
                        disabled={pending}
                        aria-haspopup="dialog"
                        onClick={() => setAsking(true)}
                        className={buttonClass({
                            color: 'weak',
                            size: 'lg',
                            off: pending && !cancel.isPending
                        })}>
                        {cancel.isPending
                            ? '취소하는 중…'
                            : group.status === 'CONFIRMED'
                              ? '대기실 해산하기'
                              : '그룹 초대 취소하기'}
                    </button>
                )}
                <Link
                    to="/matching?tab=invitation"
                    className="text-body2-semibold text-gray-6 min-h-44 self-center underline">
                    초대장 목록으로
                </Link>
            </div>
            <BaseModal
                open={asking}
                id="group-cancel-modal"
                onClose={() => setAsking(false)}>
                <ConfirmCancel
                    confirmed={group.status === 'CONFIRMED'}
                    onConfirm={() => {
                        setAsking(false)
                        run(
                            cancel,
                            group.status === 'CONFIRMED'
                                ? '대기실을 해산했어요.'
                                : '그룹 초대를 취소했어요.',
                            '취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                        )
                    }}
                />
            </BaseModal>
        </div>
    )
}

function ConfirmCancel({
    confirmed,
    onConfirm,
    onClose,
    titleId
}: BaseModalChildrenProps & { confirmed: boolean; onConfirm: () => void }) {
    return (
        <div className="rounded-16 flex flex-col gap-20 bg-white px-20 pt-24 pb-20">
            <div className="flex flex-col gap-8 text-center">
                <h2
                    id={titleId}
                    className="text-title2-bold text-gray-8">
                    {confirmed
                        ? '대기실을 해산할까요?'
                        : '그룹 초대를 취소할까요?'}
                </h2>
                <p className="text-body2-medium text-gray-6 break-keep">
                    {confirmed
                        ? '함께 들어온 친구들도 대기실에서 나가요.'
                        : '친구들의 받은 초대장에서 사라져요. 다시 보내려면 새로 초대해야 해요.'}
                </p>
            </div>
            <div className="flex flex-row gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className={`flex-1 ${buttonClass({ color: 'weak', size: 'lg' })}`}>
                    그대로 두기
                </button>
                <button
                    type="button"
                    onClick={onConfirm}
                    className={`flex-1 ${buttonClass({ color: 'primary', size: 'lg' })}`}>
                    {confirmed ? '해산하기' : '초대 취소하기'}
                </button>
            </div>
        </div>
    )
}
