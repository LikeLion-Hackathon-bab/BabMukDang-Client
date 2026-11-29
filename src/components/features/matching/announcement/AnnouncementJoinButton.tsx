import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PostResponse } from '@/apis/dto'
import { useJoinAnnouncement } from '@/query'
import { useAuthStore } from '@/store'
import { useNow } from '@/hooks/useNow'
import { announcementClosedLabel } from './announcementTime'
import { apiErrorOf, springReasonCopy } from '@/lib/serverCopy'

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

export function JoinButton({
    disabled,
    announcement,
    setSelectedAnnouncement,
    onJoinFailed
}: {
    disabled?: boolean
    announcement: PostResponse
    setSelectedAnnouncement: (announcement: PostResponse) => void
    // 실패 안내를 카드 밖에서 보여 줄 때 쓴다. 마감된 카드는 목록을 다시 불러오면 사라져서
    // 카드 안 문구도 함께 사라진다(C-F32). 없으면 카드 안에 보인다.
    onJoinFailed?: (message: string) => void
}) {
    const cache = useQueryClient()
    const myId = useAuthStore(s => s.userId)
    const now = useNow()
    const [message, setMessage] = useState('')
    const [failedJoined, setFailedJoined] = useState(false)
    // 같은 프레임의 두 번째 클릭은 isPending 반영 전에 들어오므로 ref 로 막는다. 실패했을 때만 푼다(F32)
    const joiningRef = useRef(false)
    const {
        mutate: join,
        isPending,
        isSuccess
    } = useJoinAnnouncement(
        () => {
            setSelectedAnnouncement(announcement)
            setMessage(
                '참여했어요. 모집이 끝나면 알림에서 대기실에 입장하세요.'
            )
            cache.invalidateQueries({ queryKey: ['announcements'] })
        },
        error => {
            joiningRef.current = false
            const failure = describeJoinFailure(error)
            if (onJoinFailed) onJoinFailed(failure.message)
            else setMessage(failure.message)
            setFailedJoined(failure.joined)
            // 마감·만료·경합 패배면 목록이 바뀌었으므로 다시 불러온다
            cache.invalidateQueries({ queryKey: ['announcements'] })
        }
    )
    // 모집 마감이 지난 공고는 참여를 막는다(서버도 410, contracts/post-status.md). 1분마다 다시 본다(A6)
    const closedLabel = announcementClosedLabel(announcement, now)
    const closed = closedLabel !== null
    const joined = isSuccess || failedJoined || joinedByMe(announcement, myId)
    // disabled를 쓰면 누른 버튼이 초점을 잃어, 참여 완료 대화상자를 닫은 뒤 초점이 돌아올 곳이 없다(A3).
    // 그래서 aria-disabled로 막힌 상태만 알리고 초점은 그대로 둔다. 누르는 것은 onClick에서 막는다
    const inactive = Boolean(disabled) || isPending || joined || closed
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
                {joined
                    ? '참여 완료'
                    : closed
                      ? closedLabel
                      : isPending
                        ? '참여하는 중…'
                        : '참여하기'}
            </button>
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
