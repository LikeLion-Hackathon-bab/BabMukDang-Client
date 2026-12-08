import { FROM_MATCHING, SENT_SECTION_ID } from './sendFlow'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { ProfileDefaultIcon } from '@/assets/icons'
import { BaseModal, type BaseModalChildrenProps } from '@/components/modals'
import type { SentInvitationResponse } from '@/apis/invitation'
import { useCancelInvitation } from '@/query/invitationQuery'
import { apiErrorOf } from '@/lib/serverCopy'
import {
    STATUS_LABEL,
    effectiveStatus,
    remainingText
} from './invitationStatus'
import { EmptyState } from '@/components/shared/EmptyState'

// 서버(#344) 거절 사유는 해요체 문구다. 403·404·409만 그대로 보이고 나머지는 기본 문구.
const SHOWN_STATUS = [403, 404, 409]

// 남은 시간 글자를 1분마다 다시 그린다(열어 둔 사이 마감이 지나면 '기한이 지났어요'로 바뀐다)
function useNow(intervalMs = 60_000) {
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), intervalMs)
        return () => window.clearInterval(id)
    }, [intervalMs])
    return now
}

// 매칭 > 초대장 탭의 '보낸 초대장'. 대기 중이면 취소, 끝난 초대는 다시 초대, 수락됐으면 대기실·밥약으로.
export function SentInvitationList({
    invitations
}: {
    invitations: SentInvitationResponse[]
}) {
    const now = useNow()
    const [target, setTarget] = useState<SentInvitationResponse | null>(null)
    const [notice, setNotice] = useState('')
    // 닫히는 동안 이름이 비지 않게 마지막 대상을 남긴다
    const last = useRef<SentInvitationResponse | null>(null)
    // 아주 빠른 두 번 누름도 요청 한 번(isPending 은 다음 틱에 바뀐다)
    const sending = useRef(false)
    const cancel = useCancelInvitation({
        onSuccess: () => {
            setNotice(
                `${last.current?.inviteeName ?? ''}님에게 보낸 초대를 취소했어요.`
            )
        },
        onError: e => {
            const { status, message } = apiErrorOf(e)
            setNotice(
                (status && SHOWN_STATUS.includes(status) && message) ||
                    '초대를 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        }
    })
    const shown = target ?? last.current
    return (
        <section
            id={SENT_SECTION_ID}
            tabIndex={-1}
            aria-labelledby="sent-invitations-title"
            className="rounded-12 shadow-drop-1 flex w-full flex-col gap-12 bg-white p-16">
            <h2
                id="sent-invitations-title"
                className="text-body1-semibold text-gray-8">
                보낸 초대장
            </h2>
            {invitations.length === 0 ? (
                <EmptyState
                    size="inline"
                    className="py-8"
                    title="최근 30일 동안 보낸 초대장이 없어요."
                />
            ) : (
                <ul className="flex flex-col gap-12">
                    {groupRows(invitations).map(row =>
                        row.kind === 'group' ? (
                            <GroupRow
                                key={`g${row.groupId}`}
                                groupId={row.groupId}
                                members={row.members}
                                now={now}
                            />
                        ) : (
                            <SentRow
                                key={row.invitation.invitationId}
                                invitation={row.invitation}
                                now={now}
                                busy={
                                    cancel.isPending &&
                                    cancel.variables ===
                                        row.invitation.invitationId
                                }
                                onCancel={() => {
                                    last.current = row.invitation
                                    setNotice('')
                                    setTarget(row.invitation)
                                }}
                            />
                        )
                    )}
                </ul>
            )}
            {/* 취소 결과는 목록 위에 남기지 않고 잠깐 뜨는 토스트로 알린다 */}
            <ActionToast
                message={notice || null}
                onClose={() => setNotice('')}
            />
            <BaseModal
                open={target !== null}
                id="invitation-cancel-modal"
                onClose={() => setTarget(null)}>
                <ConfirmCancel
                    name={shown?.inviteeName ?? ''}
                    pending={cancel.isPending}
                    onConfirm={() => {
                        const id = target?.invitationId
                        if (!id || sending.current) return
                        sending.current = true
                        setTarget(null)
                        cancel.mutate(id, {
                            onSettled: () => {
                                sending.current = false
                            }
                        })
                    }}
                />
            </BaseModal>
        </section>
    )
}

type Row =
    | { kind: 'one'; invitation: SentInvitationResponse }
    | { kind: 'group'; groupId: number; members: SentInvitationResponse[] }

// 그룹 초대(TimeToEat #399)는 받은 친구마다 한 줄씩 오므로 그룹 하나로 묶는다. 순서는 처음 나온 자리.
export function groupRows(list: SentInvitationResponse[]): Row[] {
    const rows: Row[] = []
    const byGroup = new Map<number, SentInvitationResponse[]>()
    for (const invitation of list) {
        const g = invitation.groupId
        if (g == null) {
            rows.push({ kind: 'one', invitation })
            continue
        }
        const members = byGroup.get(g)
        if (members) members.push(invitation)
        else {
            const fresh = [invitation]
            byGroup.set(g, fresh)
            rows.push({ kind: 'group', groupId: g, members: fresh })
        }
    }
    return rows
}

function GroupRow({
    groupId,
    members,
    now
}: {
    groupId: number
    members: SentInvitationResponse[]
    now: Date
}) {
    const states = members.map(m => effectiveStatus(m.status, m.expiresAt, now))
    const accepted = states.filter(s => s === 'APPROVED').length
    const waiting = states.filter(s => s === 'PENDING').length
    const names = members.map(m => m.inviteeName)
    const title =
        names.length > 2
            ? `${names.slice(0, 2).join(', ')} 외 ${names.length - 2}명`
            : names.join(', ')
    const first = members[0]
    return (
        <li className="flex flex-row items-center justify-between gap-12">
            <div className="flex min-w-0 flex-row items-center gap-12">
                <ProfileDefaultIcon
                    className="size-40 shrink-0"
                    aria-hidden="true"
                />
                <div className="flex min-w-0 flex-col gap-2">
                    <span className="text-body2-semibold text-gray-8 truncate">
                        {title}
                    </span>
                    <span
                        className={`text-caption-medium ${waiting ? 'text-primary-700' : 'text-gray-6'}`}>
                        그룹 초대 · 수락 {accepted}명
                        {waiting
                            ? ` · 대기 ${waiting}명 · ${remainingText(first.expiresAt, now)}`
                            : ''}
                    </span>
                </div>
            </div>
            <Link
                to={`/invitation-group/${groupId}`}
                aria-label={`${title}에게 보낸 그룹 초대 보기`}
                className={`${ACTION_CLASS} bg-primary-100 text-primary-700`}>
                그룹 보기
            </Link>
        </li>
    )
}

function SentRow({
    invitation,
    now,
    busy,
    onCancel
}: {
    invitation: SentInvitationResponse
    now: Date
    busy: boolean
    onCancel: () => void
}) {
    const status = effectiveStatus(invitation.status, invitation.expiresAt, now)
    const pending = status === 'PENDING'
    return (
        <li className="flex flex-row items-center justify-between gap-12">
            <div className="flex min-w-0 flex-row items-center gap-12">
                <ProfileDefaultIcon
                    className="size-40 shrink-0"
                    aria-hidden="true"
                />
                <div className="flex min-w-0 flex-col gap-2">
                    <span className="text-body2-semibold text-gray-8 truncate">
                        {invitation.inviteeName}
                    </span>
                    <span
                        className={`text-caption-medium ${pending ? 'text-primary-700' : 'text-gray-6'}`}>
                        {STATUS_LABEL[status]}
                        {pending &&
                            ` · ${remainingText(invitation.expiresAt, now)}`}
                    </span>
                </div>
            </div>
            <RowAction
                invitation={invitation}
                status={status}
                busy={busy}
                onCancel={onCancel}
            />
        </li>
    )
}

const ACTION_CLASS =
    'rounded-8 text-caption-semibold flex min-h-44 shrink-0 items-center justify-center px-12'

function RowAction({
    invitation,
    status,
    busy,
    onCancel
}: {
    invitation: SentInvitationResponse
    status: SentInvitationResponse['status']
    busy: boolean
    onCancel: () => void
}) {
    if (status === 'PENDING')
        return (
            <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${invitation.inviteeName}님에게 보낸 초대 취소하기`}
                disabled={busy}
                onClick={onCancel}
                className={`${ACTION_CLASS} bg-gray-2 text-gray-7 disabled:opacity-60`}>
                {busy ? '취소하는 중…' : '취소'}
            </button>
        )
    if (status === 'APPROVED')
        return invitation.hasMeeting ? (
            <Link
                to="/meeting"
                className={`${ACTION_CLASS} bg-primary-100 text-primary-700`}>
                밥약 보기
            </Link>
        ) : (
            <Link
                to={`/invitation/waiting/${invitation.invitationId}`}
                aria-label={`${invitation.inviteeName}님과의 대기실 가기`}
                className={`${ACTION_CLASS} bg-primary-100 text-primary-700`}>
                대기실 가기
            </Link>
        )
    return (
        <Link
            to={`/send-invitation/${invitation.inviteeId}`}
            state={FROM_MATCHING}
            aria-label={`${invitation.inviteeName}님에게 다시 초대하기`}
            className={`${ACTION_CLASS} bg-gray-2 text-gray-7`}>
            다시 초대
        </Link>
    )
}

function ConfirmCancel({
    name,
    pending,
    onConfirm,
    onClose,
    titleId
}: BaseModalChildrenProps & {
    name: string
    pending: boolean
    onConfirm: () => void
}) {
    return (
        <div className="rounded-16 flex flex-col gap-20 bg-white px-20 pt-24 pb-20">
            <div className="flex flex-col gap-8 text-center">
                <h2
                    id={titleId}
                    className="text-title2-bold text-gray-8">
                    초대를 취소할까요?
                </h2>
                <p className="text-body2-medium text-gray-6 break-keep">
                    {name}님의 받은 초대장에서 사라져요. 다시 보내려면 새로
                    초대해야 해요.
                </p>
            </div>
            <div className="flex flex-row gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-12 bg-gray-2 text-body1-semibold text-gray-6 min-h-48 flex-1">
                    그대로 두기
                </button>
                <button
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                    className="rounded-12 bg-primary-700 text-body1-semibold min-h-48 flex-1 text-white disabled:opacity-60">
                    초대 취소하기
                </button>
            </div>
        </div>
    )
}
