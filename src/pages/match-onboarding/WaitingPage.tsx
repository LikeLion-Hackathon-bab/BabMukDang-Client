import { formatServerMeetingTime } from '@/lib/serverTime'
import { useNavigate, useParams } from 'react-router-dom'
import { useSocket } from '@/contexts/SocketContext'
import {
    LocationGrayIcon,
    PeopleGrayIcon,
    ProfileDefaultIcon,
    TimeGrayIcon
} from '@/assets/icons'
import { useMemo, useRef, useState } from 'react'
import { useAuthStore } from '@/store'
import { nameWithTag, sameNameIds } from '@/lib/memberTag'
import { namesWithMore, stackMembers } from '@/lib/memberStack'
import { isAxiosError } from 'axios'
import { BaseModal, type BaseModalChildrenProps } from '@/components'
import { cancelAnnouncement, cancelParticipation } from '@/apis/announcement'
import { useGetAnnouncement } from '@/query'
import {
    cancelInvitation,
    groupIdOfRoom,
    leaveInvitationGroup
} from '@/apis/invitation'
import { springReasonCopy } from '@/lib/serverCopy'
import { LoadingText } from '@/components/shared/LoadState'
import { NudgeLateFriends } from '@/components/features/onboarding/NudgeLateFriends'

export function WaitingPage() {
    const { matchType, participants, locationInitial, meetingAtInitial } =
        useSocket()
    const myId = useAuthStore(s => s.userId)
    // 사진·이름은 함께할 친구만 보인다(시안 '유가은, 최강'). 인원 수는 나를 포함한다
    const friends = participants.filter(p => String(p.userId) !== String(myId))
    // 이름이 같은 사람이 있으면(나 포함) 이름 뒤에 구분 번호를 붙인다(C-05)
    const sameName = sameNameIds(
        participants.map(p => ({ id: p.userId, name: p.username }))
    )

    // 사진은 4칸까지. 넘치면 마지막 칸에 남은 수(+N)를 보인다(C-QA13, 11인 대기실)
    const avatars = stackMembers(friends, AVATAR_SLOTS)

    // 참가자는 소켓 입장 뒤에 들어오므로 participants.length 도 의존성에 둔다(13번 검증 결함 1, F24)
    const meetingInfo = useMemo(
        () => ({
            location: locationInitial,
            time: meetingAtInitial,
            maxParticipants: participants.length
        }),
        [locationInitial, meetingAtInitial, participants.length]
    )
    // 첫 방 상태를 받기 전(연결 중·연결 실패)에는 '모집 완료! 0명'처럼 틀린 내용을 보이지 않는다(FL-06).
    // 나가는 길(매칭 취소하기)은 그대로 둔다
    if (participants.length === 0)
        return (
            <div className="relative flex h-full w-full flex-col items-center justify-baseline pt-100">
                <LoadingText text="대기실 정보를 불러오는 중…" />
                <CancelMatching />
            </div>
        )
    return (
        <div className="relative flex h-full w-full flex-col items-center justify-baseline pt-100">
            {/* 메인 컨텐츠 */}
            <div className="flex flex-col items-center">
                {/* 매칭 완료 메시지 */}
                <h1
                    className={`text-title1-semibold text-center text-black ${
                        friends.length > 0 ? 'mb-24' : 'mb-32'
                    }`}>
                    {matchType === 'announcement'
                        ? '오늘의 한 끼 멤버'
                        : '한 끼 제안,'}
                    <br />
                    {matchType === 'announcement'
                        ? '모집 완료!🎉'
                        : '약속이 성사됐어요🎉'}
                </h1>

                {/* 참여자 프로필·이름(시안 1881:13900, 34번 F45). 좁은 화면에서도 한 줄에 들어가게 크기를 줄인다 */}
                {friends.length > 0 && (
                    <>
                        <ul
                            aria-label="참여자"
                            className="mb-20 ml-10 flex items-center justify-center">
                            {avatars.shown.map(participant => (
                                <li
                                    key={participant.userId}
                                    className="shadow-drop-1 -ml-10 size-[min(120px,26vw)] overflow-hidden rounded-full bg-white">
                                    <ParticipantAvatar
                                        name={participant.username}
                                        src={participant.userProfileImageURL}
                                    />
                                </li>
                            ))}
                            {avatars.more > 0 && (
                                <li className="shadow-drop-1 bg-gray-2 text-title2-bold text-gray-7 -ml-10 flex size-[min(120px,26vw)] items-center justify-center rounded-full">
                                    <span aria-hidden="true">
                                        +{avatars.more}
                                    </span>
                                    <span className="sr-only">
                                        그 밖에 {avatars.more}명
                                    </span>
                                </li>
                            )}
                        </ul>
                        <h2 className="text-title1-semibold mb-32 px-20 text-center break-keep text-black">
                            {namesWithMore(
                                friends.map(participant =>
                                    nameWithTag(
                                        participant.username,
                                        participant.userId,
                                        sameName
                                    )
                                ),
                                AVATAR_SLOTS
                            )}
                        </h2>
                    </>
                )}

                {/* Time and Location Info */}
                <div className="rounded-12 border-primary-400 mb-14 border p-16">
                    <div className="flex flex-col gap-4">
                        {/* 초대 대기실은 아직 시간·장소가 없으므로 값이 있을 때만 줄을 보인다 */}
                        {meetingInfo.time && (
                            <div className="flex items-center gap-4">
                                <TimeGrayIcon aria-hidden="true" />
                                <span className="text-body2-semibold text-black">
                                    {formatTime(meetingInfo.time)}
                                </span>
                            </div>
                        )}
                        {meetingInfo.location && (
                            <div className="flex items-center gap-4">
                                <LocationGrayIcon aria-hidden="true" />
                                <span className="text-body2-semibold text-black">
                                    {meetingInfo.location}
                                </span>
                            </div>
                        )}
                        <div className="flex items-center gap-4">
                            <PeopleGrayIcon />
                            <span className="text-body2-semibold text-black">
                                {meetingInfo.maxParticipants}명
                            </span>
                        </div>
                    </div>
                </div>

                {/* 아직 준비하지 않은 친구에게 재촉 알림(C-UX12) */}
                <NudgeLateFriends />

                {/* 매칭 취소하기 (F46, contracts/participation-cancel.md §4) */}
                <CancelMatching />
            </div>
        </div>
    )
}

// 대기실 사진 칸 수. 좁은 화면(320px)에서도 한 줄에 들어가는 수.
// 이름 줄도 같은 사람까지만 쓰고 나머지는 '외 N명'(큰 모임에서 이름이 서너 줄로 길어지지 않게)
const AVATAR_SLOTS = 4

// 사진 주소가 없거나 불러오지 못하면 기본 프로필 그림(빈 흰 원이 보이지 않게)
function ParticipantAvatar({ name, src }: { name: string; src?: string }) {
    const [failed, setFailed] = useState(false)
    if (!src || failed)
        return (
            <ProfileDefaultIcon
                role="img"
                aria-label={`${name} 프로필`}
                className="size-full"
            />
        )
    return (
        <img
            src={src}
            alt={`${name} 프로필`}
            onError={() => setFailed(true)}
            className="bg-gray-3 h-full w-full object-cover"
        />
    )
}

function formatTime(meetingAt: string) {
    // 2025-08-08T22:30(서버 KST) -> 8월 8일 오후 10:30, 브라우저 시간대와 무관
    return formatServerMeetingTime(meetingAt)
}

// 대기실 나가기: 확인 대화상자 → 공고는 DELETE /participate/{postId}, 초대는 POST /invitations/{id}/cancel.
// 204·404(이미 나감)는 소켓을 끊고 /matching으로, 409는 서버 사유를 화면 문구로 바꿔 보여 준다.
function CancelMatching() {
    const navigate = useNavigate()
    const { roomId } = useParams<{ roomId: string }>()
    const { matchType, socket } = useSocket()
    const [open, setOpen] = useState(false)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')
    const [done, setDone] = useState('')
    const busy = useRef(false)
    // 그룹 초대 대기실은 방 id 가 g+숫자다(TimeToEat #399)
    const group = matchType === 'invitation' ? groupIdOfRoom(roomId) : null
    const id = group ?? Number(roomId)
    const disabled = !Number.isFinite(id) || id <= 0 || Boolean(done)
    // E2E-11: 공고 작성자는 참여를 취소할 수 없으니(409) 대신 공고를 취소한다. 대기실이 닫히고 친구들에게 알림이 간다
    const myId = useAuthStore(s => s.userId)
    const { data: post, isPending: postLoading } = useGetAnnouncement(
        matchType === 'announcement' ? id : undefined
    )
    const isOwner =
        matchType === 'announcement' &&
        post?.author != null &&
        String(post.author.authorId) === String(myId)

    const leave = async () => {
        if (busy.current || disabled) return
        busy.current = true
        setPending(true)
        setError('')
        try {
            if (group !== null) await leaveInvitationGroup(group)
            else if (matchType === 'invitation') await cancelInvitation(id)
            else if (isOwner) {
                await cancelAnnouncement(id)
                finish('공고를 취소했어요.')
                return
            } else await cancelParticipation(id)
            finish('매칭을 취소했어요.')
        } catch (e) {
            const status = isAxiosError(e) ? e.response?.status : undefined
            if (status === 404) {
                finish('이미 나간 밥약이에요.')
                return
            }
            // 서버 합니다체 사유는 화면 문구로 바꿔 보여 준다(CE-02).
            setError(
                (status === 409 && springReasonCopy(e)) ||
                    '매칭을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        } finally {
            busy.current = false
            setPending(false)
            setOpen(false)
        }
    }
    const finish = (message: string) => {
        setDone(message)
        socket?.disconnect()
        navigate('/matching', { replace: true, state: { toast: message } })
    }

    return (
        <>
            <button
                type="button"
                aria-haspopup="dialog"
                // 공고는 작성자인지 알기 전에는 누를 수 없다(작성자가 참여 취소를 보내 409가 나지 않게)
                disabled={
                    disabled ||
                    pending ||
                    (matchType === 'announcement' && postLoading)
                }
                onClick={() => setOpen(true)}
                className="text-body1-medium text-gray-5 min-h-44 px-12 underline-offset-4 hover:underline disabled:opacity-60">
                {isOwner ? '공고 취소하기' : '매칭 취소하기'}
            </button>
            <p
                role="status"
                className="text-caption-medium text-gray-6 mt-4 text-center">
                {done}
            </p>
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700 mt-4 text-center">
                    {error}
                </p>
            )}
            <BaseModal
                open={open}
                id="cancel-matching-modal"
                onClose={() => setOpen(false)}>
                <CancelMatchingContent
                    pending={pending}
                    onConfirm={leave}
                    isOwner={isOwner}
                />
            </BaseModal>
        </>
    )
}

function CancelMatchingContent({
    titleId,
    onClose,
    onConfirm,
    pending,
    isOwner = false
}: BaseModalChildrenProps & {
    onConfirm: () => void
    pending: boolean
    isOwner?: boolean
}) {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto flex w-full max-w-400 flex-col items-center gap-20 bg-white px-20 py-24">
            <div className="flex flex-col items-center gap-8">
                <span
                    id={titleId}
                    className="text-title2-bold text-center text-black">
                    {isOwner ? '공고를 취소할까요?' : '매칭을 취소할까요?'}
                </span>
                <span className="text-body2-semibold text-gray-6 text-center break-keep">
                    {isOwner
                        ? '대기실이 닫히고 함께하던 친구들에게 취소 알림이 가요.'
                        : '나가면 이 대기실로 다시 돌아올 수 없어요.'}
                </span>
            </div>
            <div className="flex w-full gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 flex-1 rounded-full">
                    계속 기다리기
                </button>
                <button
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                    className="bg-gray-7 text-body1-semibold min-h-44 flex-1 rounded-full text-white disabled:opacity-60">
                    {pending
                        ? '취소하는 중…'
                        : isOwner
                          ? '공고 취소하기'
                          : '매칭 취소하기'}
                </button>
            </div>
        </div>
    )
}
