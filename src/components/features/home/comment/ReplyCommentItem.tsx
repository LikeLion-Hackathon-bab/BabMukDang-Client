import { kstParts, parseServerTime } from '@/lib/serverTime'
import { CommentIcon, ProfileDefaultIcon, RepplyIcon } from '@/assets/icons'
import { KebabButton } from '@/components'
import { COLORS } from '@/constants/colors'
import { useAuthStore } from '@/store'

export function ReplyCommentItem({
    profileImageUrl,
    commentAuthorName,
    comment,
    createdAt,
    authorId,
    onClickReply,
    onDelete,
    onReport
}: {
    profileImageUrl?: string
    commentAuthorName: string
    comment: string
    createdAt: string
    authorId: number
    onClickReply: () => void
    onDelete: () => void
    /** 남의 댓글 신고. 없으면 메뉴를 두지 않는다 */
    onReport?: () => void
}) {
    const { userId } = useAuthStore()
    return (
        <div className="flex flex-row items-start justify-between gap-4">
            <RepplyIcon />
            <div className="rounded-12 flex flex-grow flex-row items-start justify-between bg-white py-12 pr-8 pl-16">
                <div className="flex flex-col gap-6">
                    <div className="flex flex-col gap-8">
                        <div className="flex flex-row items-center gap-6">
                            {profileImageUrl ? (
                                <img
                                    loading="lazy"
                                    decoding="async"
                                    src={profileImageUrl}
                                    alt="profile"
                                    className="size-20 rounded-full"
                                />
                            ) : (
                                <ProfileDefaultIcon className="size-20 rounded-full" />
                            )}
                            <span className="text-body2-semibold text-black">
                                {commentAuthorName}
                            </span>
                        </div>
                        <span className="text-body1-medium text-gray-7">
                            {comment}
                        </span>
                    </div>
                    <span className="text-caption-regular text-gray-5">
                        {dateFormat(parseServerTime(createdAt))}
                    </span>
                </div>
                <div className="flex flex-row items-center gap-4">
                    {/* 키보드로도 누를 수 있게 버튼으로(12번 검증) */}
                    <button
                        type="button"
                        aria-label={`${commentAuthorName}님에게 답글 달기`}
                        onClick={onClickReply}
                        className="flex min-h-44 min-w-44 items-center justify-center">
                        <CommentIcon
                            strokecolor={COLORS.gray5}
                            aria-hidden="true"
                        />
                    </button>
                    {Number(userId) === authorId ? (
                        <KebabButton onClick={onDelete} />
                    ) : (
                        onReport && (
                            <KebabButton
                                label={`${commentAuthorName}님 댓글 더보기`}
                                items={[
                                    { label: '신고하기', onSelect: onReport }
                                ]}
                            />
                        )
                    )}
                </div>
            </div>
        </div>
    )
}

const dateFormat = (date: Date) => {
    const { year, month, day, hour: hours, minute: minutes } = kstParts(date)
    return `${year}/${month}/${day} ${hours}:${minutes}`
}
