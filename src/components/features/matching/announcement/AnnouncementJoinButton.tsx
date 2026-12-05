import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PostResponse } from '@/apis/dto'
import { useJoinAnnouncement, useWithdrawJoinRequest } from '@/query'
import { useAuthStore } from '@/store'
import { useNow } from '@/hooks/useNow'
import { announcementClosedLabel } from './announcementTime'
import { apiErrorOf, springReasonCopy } from '@/lib/serverCopy'
import {
    type JoinState,
    canToggleSeatAlert,
    fillsLastSeat,
    isFullPost,
    isPendingResult,
    joinButtonLabel,
    joinStateOf
} from './seatAlert'
import { SeatAlertToggle } from './SeatAlertToggle'

// 이미 참여했는지: 새 Spring 이 주는 joinedByMe 또는 participants[].memberId 로 판단한다.
// 옛 응답(이름만)에서는 알 수 없으므로 참여하기를 보이고, 409 를 '이미 참여했어요'로 안내한다(14번 A3).
export function joinedByMe(
    announcement: PostResponse,
    myId: string | null
): boolean {
    if (announcement.joinedByMe !== undefined) return announcement.joinedByMe
    if (!myId) return false
    return announcement.participants.some(
        p => p.memberId !== undefined && String(p.memberId) === String(myId)
    )
}

// 실패 원인별 안내(14번 A3): 409 이미 참여 또는 마지막 자리 경합, 410 만료.
// 서버 409 사유는 '이미 신청한 공고입니다.'(내가 이미 참여), '마감되었거나 인원이 가득 찬
// 공고입니다.'(경합에서 짐), 참여 요청 몰림이다. '이미 신청'만 참여 완료로 본다(C-F32).
// 서버 합니다체 문구는 그대로 내지 않고 화면 문구로 바꾼다(CE-01).
export function describeJoinFailure(error: unknown): {
    message: string
    joined: boolean
} {
    const { status, message: serverMessage } = apiErrorOf(error)
    if (status === 409) {
        const alreadyJoined = Boolean(serverMessage?.includes('이미 신청'))
        return {
            message: alreadyJoined
                ? '이미 참여한 공고예요.'
                : springReasonCopy(error) ||
                  '이미 참여했거나 모집이 끝난 공고예요.',
            joined: alreadyJoined
        }
    }
    if (status === 410)
        return { message: '모집 기간이 끝난 공고예요.', joined: false }
    if (status === 404)
        return {
            message: '삭제된 공고예요. 다른 공고를 둘러보세요.',
            joined: false
        }
    if (status === 400)
        return { message: '참여할 수 없는 공고예요.', joined: false }
    return {
        message:
            springReasonCopy(error) ||
            '참여하지 못했어요. 잠시 후 다시 시도해 주세요.',
        joined: false
    }
}

export type JoinOutcome = 'joined' | 'pending'

export function JoinButton({
    disabled,
    announcement,
    setSelectedAnnouncement,
    onJoinFailed
}: {
    disabled?: boolean
    announcement: PostResponse
    // 참여(또는 승인제 신청)에 성공하면 부른다. 대화상자 문구를 나누려고 결과를 같이 준다
    setSelectedAnnouncement: (
        announcement: PostResponse,
        outcome: JoinOutcome
    ) => void
    // 실패 안내를 카드 밖에서 보여 줄 때 쓴다. 마감된 카드는 목록을 다시 불러오면 사라져서
    // 카드 안 문구도 함께 사라진다(C-F32). 없으면 카드 안에 보인다.
    onJoinFailed?: (message: string) => void
}) {
    const cache = useQueryClient()
    const myId = useAuthStore(s => s.userId)
    const now = useNow()
    const [message, setMessage] = useState('')
    // 서버 목록을 다시 받기 전까지 화면이 들고 있는 내 상태(참여 성공·신청·철회)
    const [localState, setLocalState] = useState<JoinState | null>(null)
    const approval = Boolean(announcement.approvalRequired)
    // 같은 프레임의 두 번째 클릭은 isPending 반영 전에 들어오므로 ref 로 막는다. 실패했을 때만 푼다(F32)
    const joiningRef = useRef(false)
    // 참여 취소(모집 중 공고)와 신청 취소(승인 대기)가 같은 요청(DELETE /participate)이라 안내 문구만 나눈다
    const leavingRef = useRef<JoinState>('none')
    const refresh = () =>
        cache.invalidateQueries({ queryKey: ['announcements'] })
    const { mutate: join, isPending } = useJoinAnnouncement(
        result => {
            const pending = isPendingResult(result)
            setLocalState(pending ? 'pending' : 'joined')
            setSelectedAnnouncement(
                announcement,
                pending ? 'pending' : 'joined'
            )
            // 마지막 자리를 채웠으면 모집이 이미 끝났다(B-09)
            setMessage(
                pending
                    ? '신청했어요. 작성자가 승인하면 알림을 보내드릴게요.'
                    : fillsLastSeat(announcement)
                      ? '참여했어요. 모집이 끝나 알림함에서도 대기실에 들어갈 수 있어요.'
                      : '참여했어요. 모집이 끝나면 알림에서 대기실에 입장하세요.'
            )
            refresh()
        },
        error => {
            joiningRef.current = false
            const failure = describeJoinFailure(error)
            // 승인제 공고에서 '이미 신청'은 참여가 아니라 대기 중이다
            const message =
                approval && failure.joined
                    ? '이미 신청한 공고예요. 승인을 기다려 주세요.'
                    : failure.message
            if (onJoinFailed) onJoinFailed(message)
            else setMessage(message)
            if (failure.joined) setLocalState(approval ? 'pending' : 'joined')
            // 마감·만료·경합 패배면 목록이 바뀌었으므로 다시 불러온다
            refresh()
        }
    )
    const { mutate: withdraw, isPending: isWithdrawing } =
        useWithdrawJoinRequest(
            () => {
                joiningRef.current = false
                setMessage(
                    leavingRef.current === 'joined'
                        ? '참여를 취소했어요.'
                        : '신청을 취소했어요.'
                )
                setLocalState('none')
                refresh()
            },
            error =>
                setMessage(
                    springReasonCopy(error) ||
                        (leavingRef.current === 'joined'
                            ? '참여를 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                            : '신청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.')
                )
        )
    // 모집 마감이 지난 공고는 참여를 막는다(서버도 410, contracts/post-status.md). 1분마다 다시 본다(A6)
    const closedLabel = announcementClosedLabel(announcement, now)
    const closed = closedLabel !== null
    // 서버 상태가 바뀌면(작성자가 승인·거절, 다른 화면에서 참여·취소) 화면이 들고 있던 값은 버린다.
    // 카드는 postId 로 계속 붙어 있어서 이렇게 하지 않으면 '승인 대기 중'이 남는다
    const serverState = joinStateOf(
        announcement,
        joinedByMe(announcement, myId)
    )
    const [seenServerState, setSeenServerState] = useState(serverState)
    if (seenServerState !== serverState) {
        setSeenServerState(serverState)
        setLocalState(null)
    }
    const state = localState ?? serverState
    // disabled를 쓰면 누른 버튼이 초점을 잃어, 참여 완료 대화상자를 닫은 뒤 초점이 돌아올 곳이 없다(A3).
    // 그래서 aria-disabled로 막힌 상태만 알리고 초점은 그대로 둔다. 누르는 것은 onClick에서 막는다
    const inactive =
        Boolean(disabled) || isPending || state !== 'none' || closed
    return (
        <div className="flex w-full flex-col items-stretch gap-8">
            <button
                type="button"
                aria-disabled={inactive}
                onClick={() => {
                    if (joiningRef.current || inactive) return
                    joiningRef.current = true
                    setMessage('')
                    join(announcement.postId)
                }}
                className="bg-gray-7 text-body1-semibold min-h-44 w-full rounded-full px-16 py-10 text-white aria-disabled:cursor-default aria-disabled:opacity-50">
                {joinButtonLabel({
                    state,
                    approvalRequired: approval,
                    closedLabel,
                    pending: isPending
                })}
            </button>
            {(state === 'pending' || state === 'joined') && !closed && (
                // 모집 중에는 참여도 거둘 수 있다(E2E-12 1단계). 자리가 나면 빈자리 알림을 켠 사람에게 알림이 간다
                <button
                    type="button"
                    disabled={isWithdrawing}
                    onClick={() => {
                        leavingRef.current = state
                        withdraw(announcement.postId)
                    }}
                    className="text-caption-medium text-gray-6 min-h-44 self-center px-12 underline underline-offset-2 disabled:opacity-50">
                    {isWithdrawing
                        ? '취소하는 중…'
                        : state === 'joined'
                          ? '참여 취소하기'
                          : '신청 취소하기'}
                </button>
            )}
            {canToggleSeatAlert({ announcement, myId, state }) && (
                <>
                    {isFullPost(announcement) && (
                        <p className="text-caption-medium text-gray-6 text-center break-keep">
                            모집이 끝난 공고예요. 참여한 사람이 모두 나가 다시
                            모집하면 알려 드려요.
                        </p>
                    )}
                    <SeatAlertToggle announcement={announcement} />
                </>
            )}
            {message && (
                <p
                    role="status"
                    className="text-caption-medium text-center break-keep">
                    {message}
                </p>
            )}
        </div>
    )
}
