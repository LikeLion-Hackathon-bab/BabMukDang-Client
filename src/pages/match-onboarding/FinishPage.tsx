import { formatServerMeetingTime } from '@/lib/serverTime'
import { useNavigate } from 'react-router-dom'
import { useSocket } from '@/contexts/SocketContext'
import { LocationGrayIcon, PeopleGrayIcon, TimeGrayIcon } from '@/assets/icons'

export function FinishPage() {
    const navigate = useNavigate()
    const { matchType, participants, finalState } = useSocket()

    return (
        <>
            <div className="relative flex h-full w-full flex-col items-center justify-baseline pt-100">
                {/* 메인 컨텐츠 */}
                <div className="flex flex-col items-center">
                    {/* 매칭 완료 메시지 */}
                    <h1 className="text-title1-semibold mb-32 text-center text-black">
                        약속이 확정되었어요! 맛있는 하루되세요🎉
                    </h1>

                    {matchType === 'announcement' && (
                        <button onClick={() => navigate('/meeting')}>
                            내 밥약에서 확인하기
                        </button>
                    )}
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
                                <TimeGrayIcon />
                                <span className="text-body2-semibold text-black">
                                    {finalState?.time &&
                                        formatTime(finalState.time)}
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
    const range = /^(\d{2}):(\d{2})–\d{2}:\d{2}$/.exec(meetingAt)
    if (range)
        return `한국 시간 ${Number(range[1])}시${range[2] === '00' ? '' : ' ' + Number(range[2]) + '분'}`
    // 2025-08-08T22:30(서버 KST) -> 8월 8일 오후 10시 30분, 브라우저 시간대와 무관
    return formatServerMeetingTime(meetingAt)
}
