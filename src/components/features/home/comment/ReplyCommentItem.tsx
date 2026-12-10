import { RepplyIcon } from '@/assets/icons'
import { DeletedComment } from './CommentEditor'
import { CommentBody, type CommentItemProps } from './CommentBody'

export function ReplyCommentItem({
    deleted = false,
    ...props
}: CommentItemProps) {
    if (deleted) return <DeletedComment reply={true} />
    return (
        <div className="flex flex-row items-start justify-between gap-4">
            <RepplyIcon />
            <CommentBody
                {...props}
                className="rounded-12 flex flex-grow flex-row items-start justify-between bg-white py-12 pr-8 pl-16"
            />
        </div>
    )
}
