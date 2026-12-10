import { useState } from 'react'
import { CommentEditor } from './CommentEditor'
import { CommentIcon, ProfileDefaultIcon } from '@/assets/icons'
import { KebabButton } from '@/components/shared/KebabButton'
import { RelativeTime } from '@/components/shared/RelativeTime'
import { COLORS } from '@/constants/colors'
import { useAuthStore } from '@/store'

export type CommentItemProps = {
    profileImageUrl?: string
    commentAuthorName: string
    comment: string
    createdAt: string
    authorId: number
    onClickReply: () => void
    onDelete: () => void
    /** 남의 댓글 신고. 없으면 메뉴를 두지 않는다 */
    onReport?: () => void
    /** 남의 댓글 쓴 사람 차단(E-06). 없으면 메뉴에 두지 않는다 */
    onBlock?: () => void
    /** 고친 시각. 있으면 날짜 옆에 '수정됨' */
    editedAt?: string | null
    /** 답글이 있어 자리만 남은 지운 댓글 */
    deleted?: boolean
    /** 내 댓글 고치기. 없으면 메뉴에 두지 않는다 */
    onEdit?: (content: string) => Promise<unknown>
}

// 댓글과 답글이 같이 쓰는 본문: 쓴 사람, 글(또는 고치기 칸), 시각, 답글·더보기 버튼.
// 답글은 이 본문을 화살표와 흰 상자로 감싸기만 한다(ReplyCommentItem).
export function CommentBody({
    profileImageUrl,
    commentAuthorName,
    comment,
    createdAt,
    authorId,
    onClickReply,
    onDelete,
    onReport,
    onBlock,
    editedAt,
    onEdit,
    className
}: Omit<CommentItemProps, 'deleted'> & { className: string }) {
    const { userId } = useAuthStore()
    const [editing, setEditing] = useState(false)
    const isMine = Number(userId) === authorId
    return (
        <div className={className}>
            <div className="flex min-w-0 flex-1 flex-col gap-6">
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
                    {editing && onEdit ? (
                        <CommentEditor
                            initial={comment}
                            authorName={commentAuthorName}
                            onSave={async content => {
                                await onEdit(content)
                                setEditing(false)
                            }}
                            onCancel={() => setEditing(false)}
                        />
                    ) : (
                        <span className="text-body1-medium text-gray-7 break-words whitespace-pre-wrap">
                            {comment}
                        </span>
                    )}
                </div>
                <span className="text-caption-regular text-gray-5">
                    <RelativeTime value={createdAt} />
                    {editedAt ? ' · 수정됨' : ''}
                </span>
            </div>
            <div
                className={`flex flex-row items-center gap-4 ${editing ? 'hidden' : ''}`}>
                {/* 키보드로도 누를 수 있게 버튼으로(12번 검증). 옆 더보기는 누르는 영역을 오른쪽 여백으로 밀어 이 버튼을 덮지 않는다(C-FU6) */}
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
                {isMine ? (
                    <KebabButton
                        hitAlign="end"
                        label="내 댓글 더보기"
                        items={[
                            ...(onEdit
                                ? [
                                      {
                                          label: '수정하기',
                                          onSelect: () => setEditing(true)
                                      }
                                  ]
                                : []),
                            {
                                label: '삭제하기',
                                onSelect: onDelete,
                                danger: true
                            }
                        ]}
                    />
                ) : (
                    onReport && (
                        <KebabButton
                            hitAlign="end"
                            label={`${commentAuthorName}님 댓글 더보기`}
                            items={[
                                { label: '신고하기', onSelect: onReport },
                                ...(onBlock
                                    ? [
                                          {
                                              label: `${commentAuthorName}님 차단하기`,
                                              onSelect: onBlock,
                                              danger: true
                                          }
                                      ]
                                    : [])
                            ]}
                        />
                    )
                )}
            </div>
        </div>
    )
}
