import { formatServerMeetingTime } from '@/lib/serverTime'
import {
    dDayLabel,
    formatRoomDate,
    formatRoomTime
} from '@/components/features/onboarding/roomText'
import { useNavigate } from 'react-router-dom'
import { useState, type CSSProperties } from 'react'
import { useSocket } from '@/contexts/SocketContext'
import { useResolvedPlace } from '@/hooks/useResolvedPlace'
import { useAuthStore } from '@/store'
import { nameWithTag, sameNameIds } from '@/lib/memberTag'
import { AVATAR_SLOTS, namesWithMore, stackMembers } from '@/lib/memberStack'
import { COLORS } from '@/constants/colors'
import { Utensils } from 'lucide-react'
import {
    LocationGrayIcon,
    ProfileDefaultIcon,
    TimeGrayIcon
} from '@/assets/icons'

export function FinishPage() {
    const navigate = useNavigate()
    const {
        socket,
        matchType,
        participants,
        finalState,
        meetingAtInitial,
        stageBanner
    } = useSocket()
    const myId = useAuthStore(s => s.userId)
    // 함께할 친구만 사진·이름으로 보인다(시안 1983:7358 '유가은')
    const friends = participants.filter(p => String(p.userId) !== String(myId))
    // 이름이 같은 사람이 있으면(나 포함) 이름 뒤에 구분 번호를 붙인다(C-05)
    // 대기실과 같이 사진 4칸, 넘치면 '+N'. 이름 줄도 같은 사람까지(C-QA13)
    const avatars = stackMembers(friends, AVATAR_SLOTS)
    const sameName = sameNameIds(
        participants.map(p => ({ id: p.userId, name: p.username }))
    )
    // 완료 화면에는 준비 버튼이 없으므로, 나갈 때 준비 신호를 보내
    // Socket이 모두 준비된 방을 정리할 수 있게 한다.
    const handleConfirm = () => {
        socket?.emit('ready-state', { isReady: true })
        navigate('/meeting')
    }
    // 공고방은 시간 단계가 없어 공고 시각(meetingAtInitial)을 쓴다(16번 R-5).
    // 초대방은 정한 날짜와 시간을 함께 보인다(17번 N1).
    const timeText =
        matchType === 'invitation'
            ? [
                  formatRoomDate(finalState?.date),
                  formatRoomTime(finalState?.time)
              ]
                  .filter(Boolean)
                  .join(' ')
            : finalState?.time
              ? formatTime(finalState.time)
              : meetingAtInitial
                ? formatServerMeetingTime(meetingAtInitial)
                : ''
    // 약속 날까지 남은 날(시안 'D-3'). 공고는 공고 시각, 초대는 정한 날짜
    const dDay = dDayLabel(
        matchType === 'invitation'
            ? finalState?.date
            : finalState?.time && !isClockOnly(finalState.time)
              ? finalState.time
              : meetingAtInitial
    )
    // 장소·식당은 화면이 카카오에서 다시 찾아 이름을 보인다. 못 찾으면 서버가 준 글자(C-KP1)
    const locationFound = useResolvedPlace(finalState?.location?.ref)
    const restaurantFound = useResolvedPlace(finalState?.restaurant?.ref)
    // 지도에서 고른 점은 이름이 없어 주소를 먼저 보인다
    const place =
        locationFound.place?.name ||
        locationFound.place?.address ||
        finalState?.location?.label
    const restaurant =
        restaurantFound.place?.name || finalState?.restaurant?.label

    return (
        <div className="relative flex h-full w-full flex-col items-center justify-baseline pt-100">
            <div className="flex w-full flex-col items-center px-20">
                {/* 시안처럼 두 줄로 끊는다 */}
                <h1 className="text-title1-semibold motion-rise-in mb-32 text-center break-keep text-black">
                    밥약이 확정됐어요!
                    <br />
                    맛있는 시간 보내세요🎉
                </h1>

                {friends.length > 0 && (
                    <>
                        <ul
                            aria-label="함께하는 친구"
                            className="mb-20 ml-10 flex items-center justify-center">
                            {avatars.shown.map((friend, i) => (
                                <li
                                    key={friend.userId}
                                    // 친구 사진이 하나씩 튀어나온다
                                    style={
                                        {
                                            '--motion-delay': `${150 + i * 80}ms`
                                        } as CSSProperties
                                    }
                                    className="shadow-drop-1 motion-pop-in -ml-10 size-[min(120px,26vw)] overflow-hidden rounded-full bg-white">
                                    <FriendAvatar
                                        name={friend.username}
                                        src={friend.userProfileImageURL}
                                    />
                                </li>
                            ))}
                            {avatars.more > 0 && (
                                <li
                                    style={
                                        {
                                            '--motion-delay': `${150 + avatars.shown.length * 80}ms`
                                        } as CSSProperties
                                    }
                                    className="shadow-drop-1 motion-pop-in bg-gray-2 text-title2-bold text-gray-7 -ml-10 flex size-[min(120px,26vw)] items-center justify-center rounded-full">
                                    <span aria-hidden="true">
                                        +{avatars.more}
                                    </span>
                                    <span className="sr-only">
                                        그 밖에 {avatars.more}명
                                    </span>
                                </li>
                            )}
                        </ul>
                        <h2
                            style={
                                {
                                    '--motion-delay': '330ms'
                                } as CSSProperties
                            }
                            className="text-title1-semibold motion-rise-in mb-32 text-center break-keep text-black">
                            {namesWithMore(
                                friends.map(friend =>
                                    nameWithTag(
                                        friend.username,
                                        friend.userId,
                                        sameName
                                    )
                                ),
                                AVATAR_SLOTS
                            )}
                        </h2>
                    </>
                )}

                {/* 시간(남은 날)·만날 장소·식당(시안 카드) */}
                <div
                    style={{ '--motion-delay': '420ms' } as CSSProperties}
                    className="rounded-12 border-primary-400 motion-rise-in max-w-full border p-16">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-4">
                            <TimeGrayIcon aria-hidden="true" />
                            <span className="text-body2-semibold text-black">
                                {timeText || '시간 미정'}
                            </span>
                            {dDay && (
                                <span className="bg-primary-100 text-primary-700 text-caption-medium rounded-full px-8 py-2">
                                    {dDay}
                                </span>
                            )}
                        </div>
                        {place && (
                            <div className="flex items-center gap-4">
                                <LocationGrayIcon aria-hidden="true" />
                                <span className="text-body2-semibold break-words text-black">
                                    {place}
                                </span>
                            </div>
                        )}
                        {restaurant && (
                            <div className="flex items-center gap-4">
                                <Utensils
                                    aria-hidden="true"
                                    color={COLORS.gray4}
                                    strokeWidth={1.5}
                                    className="size-16 shrink-0"
                                />
                                <span className="text-body2-semibold break-words text-black">
                                    {restaurant}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
                {/* 마지막 단계를 서버가 정했으면(마감·동점) 왜 이 식당인지 남긴다(C-02).
                    단계 화면의 배너는 완료 화면에 없어 여기서 보인다 */}
                {stageBanner && (
                    <p
                        role="status"
                        style={{ '--motion-delay': '460ms' } as CSSProperties}
                        className="rounded-12 text-body2-medium text-gray-8 motion-rise-in bg-primary-100 mt-12 max-w-full px-16 py-12 text-center break-keep">
                        {stageBanner}
                    </p>
                )}
            </div>

            {/* 하단 주황 버튼(시안 '확인'). 누르면 내 밥약으로 가므로 행선지를 글자로 밝힌다(F61) */}
            <div
                style={{ '--motion-delay': '500ms' } as CSSProperties}
                className="inset-x-app motion-rise-in fixed bottom-38 z-50 px-20">
                <button
                    type="button"
                    onClick={handleConfirm}
                    className="bg-primary-main text-title2-bold h-60 w-full rounded-full text-white">
                    내 밥약에서 확인하기
                </button>
            </div>
        </div>
    )
}

// 사진 주소가 없거나 불러오지 못하면 기본 프로필 그림
function FriendAvatar({ name, src }: { name: string; src?: string }) {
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

const isClockOnly = (value: string) =>
    /^\d{1,2}:\d{2}(–\d{1,2}:\d{2})?$/.test(value)

function formatTime(meetingAt: string) {
    if (isClockOnly(meetingAt)) return formatRoomTime(meetingAt) ?? meetingAt
    // 2025-08-08T22:30(서버 KST) -> 8월 8일 오후 10:30, 브라우저 시간대와 무관
    return formatServerMeetingTime(meetingAt)
}
