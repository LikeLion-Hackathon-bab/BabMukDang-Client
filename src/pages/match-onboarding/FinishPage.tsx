import { formatServerMeetingTime } from '@/lib/serverTime'
import {
    formatRoomDate,
    formatRoomTime
} from '@/components/features/onboarding/roomText'
import { useNavigate } from 'react-router-dom'
import { useSocket } from '@/contexts/SocketContext'
import { LocationGrayIcon, PeopleGrayIcon, TimeGrayIcon } from '@/assets/icons'

export function FinishPage() {
    const navigate = useNavigate()
    const { socket, matchType, participants, finalState, meetingAtInitial } =
        useSocket()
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

    return (
        <>
            <div className="relative flex h-full w-full flex-col items-center justify-baseline pt-100">
                {/* 메인 컨텐츠 */}
                <div className="flex flex-col items-center">
                    {/* 매칭 완료 메시지 */}
                    <h1 className="text-title1-semibold mb-32 px-20 text-center break-keep text-black">
                        약속이 확정되었어요! 맛있는 하루되세요🎉
                    </h1>

                    {/* 초대 결과도 /meeting 에 저장되므로 두 종류 모두 보인다(17번 N2) */}
                    <button
                        type="button"
                        onClick={handleConfirm}
                        className="rounded-12 text-body1-semibold mb-24 min-h-44 bg-black px-24 py-12 text-white">
                        내 밥약에서 확인하기
                    </button>
                    {/* 프로필 이미지 */}
                    {/* <div className="ml-10 flex items-center justify-center">
                        {participants?.map(participant => (
                            <div
                                key={participant.userId}
                                className="shadow-drop-1 mb-20 -ml-10 size-120 overflow-hidden rounded-full">
                                {participant?.userProfileImageURL ? (
                                    <img
                                        src={participant.userProfileImageURL}
                                        alt={`${participant.username} 프로필`}
                                        className="bg-gray-3 h-full w-full object-cover"
                                    />
                                ) : (
                                    <ProfileDefaultIcon className="size-full" />
                                )}
                            </div>
                        ))}
                    </div>

                    {/* 사용자 이름 */}
                    {/* <h2 className="text-title1-semibold mb-32 text-black"> 
                        {participants
                            .map(participant => participant.username)
                            .join(', ')}{' '}
                        님
                    </h2> */}

                    {/* Time and Location Info */}
                    <div className="rounded-12 border-primary-400 mb-14 border p-16">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-4">
                                <TimeGrayIcon aria-hidden="true" />
                                <span className="text-body2-semibold text-black">
                                    {timeText || '시간 미정'}
                                </span>
                            </div>
                            <div className="flex items-center gap-4">
                                <LocationGrayIcon />
                                <span className="text-body2-semibold text-black">
                                    {finalState?.restaurant?.place_name ??
                                        finalState?.location?.address}
                                </span>
                            </div>
                            <div className="flex items-center gap-4">
                                <PeopleGrayIcon />
                                <span className="text-body2-semibold text-black">
                                    {participants.length}명
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    )
}
function formatTime(meetingAt: string) {
    if (/^\d{1,2}:\d{2}(–\d{1,2}:\d{2})?$/.test(meetingAt))
        return formatRoomTime(meetingAt) ?? meetingAt
    // 2025-08-08T22:30(서버 KST) -> 8월 8일 오후 10시 30분, 브라우저 시간대와 무관
    return formatServerMeetingTime(meetingAt)
}
