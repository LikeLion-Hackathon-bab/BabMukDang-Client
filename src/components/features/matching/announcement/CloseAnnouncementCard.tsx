import { isUnlimitedTargetCount } from './targetCount'
import { PostResponse } from '@/apis/dto'
import { formatAnnouncementTimeLeft } from './announcementTime'
import { formatServerMeetingTime } from '@/lib/serverTime'
import { useNow } from '@/hooks/useNow'
import {
    ProfileDefaultIcon,
    LocationWhiteIcon,
    TimeWhiteIcon,
    PeopleWhiteIcon
} from '@/assets/icons'

export function CloseAnnouncementCard({
    announcement
}: {
    announcement: PostResponse
}) {
    const now = useNow()
    return (
        <div
            className={`shadow-drop-1 rounded-16 flex h-353 w-full flex-col overflow-hidden bg-white px-12 py-8 transition-all duration-200`}>
            {/* Header with creator info and time left */}
            <div className="mb-12 flex items-center justify-between">
                <div className="flex items-center gap-8">
                    <ProfileDefaultIcon className="size-20" />
                    <span className="text-body1-semibold min-w-0 break-words break-keep">
                        {announcement.author.name}
                    </span>
                </div>
                <span className="text-caption-medium text-gray-5">
                    {/* 서버 원문 createdAt 대신 남은 시간, 닫혔으면 '기간 만료'/'마감'(N8, TimeToEat#130) */}
                    {formatAnnouncementTimeLeft(announcement, now)}
                </span>
            </div>

            {/* Title */}
            <div className="mb-16 text-center">
                {/* 100자 메시지가 카드 밖으로 넘쳐 아래 마감 버튼이 일시 상자를 가렸다(C-F30).
                    카드를 늘리면 마감 버튼이 시트 아래로 밀려 누를 수 없으므로, 두 줄까지만 보이고 말줄임한다.
                    전체 글은 다른 사람이 보는 공고 카드에 그대로 나온다 */}
                <span className="text-title1-bold line-clamp-2 break-words break-keep whitespace-pre-line">
                    {announcement.message}
                </span>
            </div>

            {/* Time and Location Info */}
            <div className="rounded-12 bg-primary-700 mb-16 p-16">
                <div className="flex flex-col gap-8">
                    <div className="flex items-center gap-4">
                        <TimeWhiteIcon />
                        <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                            {/* 서버 원문 대신 '1월 2일 오후 1:00'(14번 A2, 20번 BV2) */}
                            {formatServerMeetingTime(announcement.meetingAt)}
                        </span>
                    </div>
                    <div className="flex items-center gap-4">
                        <LocationWhiteIcon />
                        <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                            {announcement.location}
                        </span>
                    </div>
                    <div className="flex items-center gap-4">
                        <PeopleWhiteIcon />
                        <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                            {announcement.participants.length}/
                            {isUnlimitedTargetCount(announcement.targetCount)
                                ? '제한 없음'
                                : `${announcement.targetCount}명`}
                        </span>
                    </div>
                </div>
            </div>

            {/* Participants */}
            <div className="mb-12">
                <span className="text-caption-medium text-gray-5">
                    함께 하는 친구
                </span>
            </div>

            {/* 참여자가 많으면 줄이 늘어 카드 아래로 잘렸다(C-F30 후속). 남은 높이 안에서 스크롤한다 */}
            <div
                role="group"
                aria-label="함께 하는 친구"
                className="rounded-20 border-primary-200 min-h-0 shrink overflow-y-auto border p-8">
                {announcement.participants.length === 0 ? (
                    // 참여자가 없으면 빈 테두리만 보여 고장 난 것처럼 보였다. 무엇이 올지 알려 준다
                    <p className="text-caption-medium text-gray-5 py-4 text-center break-keep">
                        아직 참여한 친구가 없어요
                    </p>
                ) : (
                    <ul className="flex flex-row flex-wrap gap-8">
                        {announcement.participants.map((participant, index) => (
                            <li
                                key={index}
                                className="flex items-center gap-8">
                                <ProfileDefaultIcon className="size-20" />
                                <span className="text-body2-medium">
                                    {participant.name}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    )
}
