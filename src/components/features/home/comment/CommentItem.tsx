import { DeletedComment } from './CommentEditor'
import { CommentBody, type CommentItemProps } from './CommentBody'

export function CommentItem({ deleted = false, ...props }: CommentItemProps) {
    if (deleted) return <DeletedComment reply={false} />
    return (
        <CommentBody
            {...props}
            className="flex flex-row items-start justify-between"
        />
    )
}
