import { cn } from '@/lib/utils'
import { memberTag } from '@/lib/memberTag'

// 닉네임 옆 구분 번호(#4821). 같은 이름이 여럿일 때 누가 누군지 가린다
export function MemberTag({
    memberId,
    className
}: {
    memberId: number | string
    className?: string
}) {
    const tag = memberTag(memberId)
    if (!tag) return null
    return (
        <span
            className={cn(
                'text-caption-regular text-gray-5 shrink-0 font-normal',
                className
            )}>
            {tag}
        </span>
    )
}
