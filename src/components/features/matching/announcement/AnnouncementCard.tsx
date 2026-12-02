import { formatServerMeetingTime } from '@/lib/serverTime'
import { isUnlimitedTargetCount } from './targetCount'
import { formatAnnouncementTimeLeft as formatTimeLeft } from './announcementTime'
import { PostResponse } from '@/apis/dto'
import { useNow } from '@/hooks/useNow'
import { useAuthStore } from '@/store'
import { KebabButton } from '@/components/shared/KebabButton'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import {
    ProfileDefaultIcon,
    EmptyViewIcon,
    LocationWhiteIcon,
    TimeWhiteIcon,
    PeopleWhiteIcon
} from '@/assets/icons'

export function AnnouncementCard({
    announcement,
    cardRef,
    index,
    currentIndex,
    isActive
}: {
    announcement: PostResponse
    cardRef: React.RefObject<HTMLDivElement>
    index: number
    currentIndex: number
    isActive: boolean
}) {
    const now = useNow()
    const { userId } = useAuthStore()
    const isMine = announcement.author.authorId === Number(userId)
    const { openReport, reportUi } = useReportFlow()
    return (
        <div
            ref={currentIndex === index ? cardRef : null}
            // 옆 카드는 흐리게 보이는 미리보기다. 이름은 바깥 버튼의 aria-label이 주고, 안 내용은 비활성으로 둔다
            inert={!isActive}
            // 높이를 고정하면 메시지가 3줄 이상일 때 '함께 하는 친구' 줄이 잘린다. 최소 높이만 둔다
            className={`shadow-drop-1 rounded-16 flex min-h-353 w-full flex-col items-center justify-between gap-12 bg-white px-12 py-8 transition-all duration-200 ${
                isActive ? 'cursor-pointer hover:shadow-lg' : 'cursor-pointer'
            }`}>
            {/* 작성자. 시안의 ⋮(공고 삭제, F35)는 보류 기능이라 남의 공고 카드의 ⋮에는 신고만 둔다 */}
            <div className="flex w-full items-center gap-8 [&>img]:shrink-0 [&>svg]:shrink-0">
                {announcement.author.profileImageUrl ? (
                    <img
                        loading="lazy"
                        decoding="async"
                        src={announcement.author.profileImageUrl}
                        alt="profile"
                        className="size-20 rounded-full"
                    />
                ) : (
                    <ProfileDefaultIcon className="size-20" />
                )}
                <span className="text-body1-semibold min-w-0 flex-1 break-words break-keep">
                    {announcement.author.name}
                </span>
                {!isMine && (
                    <KebabButton
                        className="shrink-0"
                        label={`${announcement.author.name}님 공고 더보기`}
                        items={[
                            {
                                label: '신고하기',
                                onSelect: () =>
                                    openReport({
                                        type: 'POST',
                                        id: announcement.postId
                                    })
                            }
                        ]}
                    />
                )}
            </div>
            {reportUi}

            {/* 남은 시간과 제목(시안 1356:6026: '30분 후 종료'를 제목 위 가운데) */}
            <div className="flex w-full max-w-218 flex-col gap-20">
                <div className="flex flex-col items-center gap-8 text-center">
                    <span className="text-caption-medium text-gray-5">
                        {formatTimeLeft(announcement, now)}
                    </span>
                    {/* E2E-12 승인제 공고: 참여하려면 작성자 승인이 필요하다 */}
                    {announcement.approvalRequired && (
                        <span className="rounded-4 bg-primary-100 text-caption-medium text-primary-700 px-6 py-2">
                            승인 후 참여
                        </span>
                    )}
                    <span className="text-title1-bold break-words break-keep whitespace-pre-line">
                        {announcement.message}
                    </span>
                </div>

                {/* Time and Location Info */}
                <div className="rounded-12 bg-primary-700 p-16">
                    <div className="flex flex-col gap-8">
                        <div className="flex items-start gap-4 [&>svg]:shrink-0">
                            <TimeWhiteIcon />
                            <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                                {formatTime(announcement.meetingAt)}
                                {/* 2025-08-08T22:30 */}
                            </span>
                        </div>
                        <div className="flex items-start gap-4 [&>svg]:shrink-0">
                            <LocationWhiteIcon />
                            <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                                {announcement.location}
                            </span>
                        </div>
                        <div className="flex items-start gap-4 [&>svg]:shrink-0">
                            <PeopleWhiteIcon />
                            <span className="text-body2-semibold min-w-0 break-words break-keep text-white">
                                {announcement.participants.length}/
                                {isUnlimitedTargetCount(
                                    announcement.targetCount
                                )
                                    ? '제한 없음'
                                    : `${announcement.targetCount}명`}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="flex w-full flex-col gap-8">
                {/* Participants */}
                <span className="text-caption-medium text-gray-5">
                    함께 하는 친구
                </span>

                <div
                    role="group"
                    aria-label="함께 하는 친구"
                    className="rounded-20 border-primary-200 min-h-40 border p-8">
                    {announcement.participants.length === 0 ? (
                        // 참여자가 없으면 빈 테두리만 보여 고장 난 것처럼 보였다. 나의 공고 카드와 같은 문구로 알려 준다
                        <p className="text-caption-medium text-gray-5 py-4 text-center break-keep">
                            아직 참여한 친구가 없어요
                        </p>
                    ) : (
                        <ul className="flex flex-row flex-wrap gap-8">
                            {announcement.participants.map(
                                (participant, index) => (
                                    <li
                                        key={index}
                                        className="flex min-w-0 items-center gap-8 [&>img]:shrink-0 [&>svg]:shrink-0">
                                        {participant.profileImageUrl ? (
                                            <img
                                                loading="lazy"
                                                decoding="async"
                                                src={
                                                    participant.profileImageUrl
                                                }
                                                alt=""
                                                className="size-20 rounded-full"
                                            />
                                        ) : (
                                            <ProfileDefaultIcon className="size-20" />
                                        )}
                                        <span className="text-body2-medium min-w-0 break-words break-keep">
                                            {participant.name}
                                        </span>
                                    </li>
                                )
                            )}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    )
}

export function EmptyAnnouncementCard() {
    return (
        <div className="shadow-drop-1 rounded-16 h-353 w-280 max-w-full bg-white px-12 py-8">
            <div className="flex h-full flex-col items-center justify-center gap-16">
                <div className="flex w-136 flex-col items-center gap-16">
                    <EmptyViewIcon />
                    <span className="text-body1-semibold text-gray-5 text-center whitespace-pre-line">
                        {'오늘은 아직 올라온\n공고가 없어요'}
                    </span>
                </div>
            </div>
        </div>
    )
}

function formatTime(meetingAt: string) {
    // 2025-08-08T22:30(서버 KST) -> 8월 8일 오후 10:30, 브라우저 시간대와 무관
    return formatServerMeetingTime(meetingAt)
}
