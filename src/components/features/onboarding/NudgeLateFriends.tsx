import { useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { useParams } from 'react-router-dom'
import { useSocket } from '@/contexts/SocketContext'
import { useAuthStore } from '@/store'
import { groupIdOfRoom } from '@/apis/invitation'
import { nudgeResultCopy, nudgeWaitingFriends } from '@/apis/meeting'
import { springReasonCopy } from '@/lib/serverCopy'
import { askReadyUserIds, lateFriendIds } from '@/lib/waitingNudge'

// 대기실 재촉 알림(C-UX12). 나 말고 아직 준비하지 않은 친구가 있을 때만 버튼을 보인다.
// 누르면 Socket 에 지금 준비한 사람을 묻고, 나머지 친구에게 Spring 이 알림을 보낸다(같은 사람에게 5분에 한 번)
export function NudgeLateFriends() {
    const { roomId } = useParams<{ roomId: string }>()
    const { matchType, socket, participants, readyCount, isSelfReady } =
        useSocket()
    const myId = useAuthStore(s => s.userId)
    const [pending, setPending] = useState(false)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const busy = useRef(false)

    const group = matchType === 'invitation' ? groupIdOfRoom(roomId) : null
    const id = group ?? Number(roomId)
    const kind =
        group !== null
            ? 'group'
            : matchType === 'invitation'
              ? 'invitation'
              : 'announcement'
    // 나를 뺀 준비 안 한 사람 수. 나만 준비 안 했으면 보낼 사람이 없으니 버튼을 숨긴다
    const lateOthers = participants.length - readyCount - (isSelfReady ? 0 : 1)
    const someoneLate = participants.length > 1 && lateOthers > 0
    if (!someoneLate || !Number.isSafeInteger(id) || id <= 0) return null

    const nudge = async () => {
        if (busy.current) return
        busy.current = true
        setPending(true)
        setMessage('')
        setError('')
        try {
            const readyIds = await askReadyUserIds(socket)
            if (readyIds === null) {
                setError('연결이 불안정해요. 잠시 후 다시 눌러 주세요.')
                return
            }
            const targets = lateFriendIds(participants, myId, readyIds)
            if (targets.length === 0) {
                setMessage('친구들이 모두 준비했어요.')
                return
            }
            setMessage(
                nudgeResultCopy(await nudgeWaitingFriends(kind, id, targets))
            )
        } catch (e) {
            const status = isAxiosError(e) ? e.response?.status : undefined
            setError(
                status === 404
                    ? '이미 끝난 대기실이에요.'
                    : (status === 400 && springReasonCopy(e)) ||
                          '알림을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        } finally {
            busy.current = false
            setPending(false)
        }
    }

    return (
        // 준비를 마치면 화면 전체가 잠긴다(OnboardingLayout pointer-events-none). 재촉은 준비한 사람이 누르므로 풀어 둔다
        <div className="pointer-events-auto mb-8 flex flex-col items-center">
            <button
                type="button"
                disabled={pending}
                onClick={nudge}
                className="border-primary-400 text-body2-semibold text-primary-700 min-h-44 rounded-full border bg-white px-16 disabled:opacity-60">
                {pending
                    ? '알림 보내는 중…'
                    : '아직 준비 안 한 친구에게 알림 보내기'}
            </button>
            <p
                role="status"
                className="text-caption-medium text-gray-6 mt-4 text-center">
                {message}
            </p>
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700 mt-4 text-center">
                    {error}
                </p>
            )}
        </div>
    )
}
