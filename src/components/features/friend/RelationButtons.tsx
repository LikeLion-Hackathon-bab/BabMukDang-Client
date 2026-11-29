import { clsx as cn } from 'clsx'

import type { FriendRelation } from '@/apis/friends'
import { useFriendAction, type FriendActionInput } from '@/query/friendsQuery'

// 관계에 따른 버튼: NONE '친구 요청', SENT '요청 취소', RECEIVED '수락'·'거절', FRIEND '친구'(누를 수 없음).
// 회원 검색 결과·추천·친구 프로필이 같이 쓴다. 진행 중에는 모든 버튼을 막는다(연속 클릭 방지).
const PRIMARY =
    'bg-primary-main text-body2-semibold min-h-44 shrink-0 rounded-full px-16 text-white disabled:opacity-50'
const SECONDARY =
    'border-gray-2 text-body2-semibold text-gray-7 min-h-44 shrink-0 rounded-full border bg-white px-16 disabled:opacity-50'

export function RelationButtons({
    memberId,
    nickname,
    relation,
    requestId,
    className,
    describedBy
}: {
    memberId: number
    nickname: string
    relation: FriendRelation
    requestId: number | null
    className?: string
    // 동명이인을 화면 낭독기로 구분하도록 같은 줄의 설명(함께 아는 친구 수 등) id
    describedBy?: string
}) {
    const { run, isPending, variables } = useFriendAction()
    const busy = (action: FriendActionInput['action']) =>
        isPending && variables?.action === action
    const act = (action: FriendActionInput['action']) =>
        run({ action, memberId, requestId, nickname })

    if (relation === 'FRIEND')
        return (
            <span
                className={cn(
                    'bg-gray-1 text-body2-semibold text-gray-6 flex min-h-36 shrink-0 items-center rounded-full px-14',
                    className
                )}>
                친구
            </span>
        )
    return (
        <div
            className={cn('flex shrink-0 items-center gap-6', className)}
            aria-busy={isPending}>
            {relation === 'NONE' && (
                <button
                    type="button"
                    className={PRIMARY}
                    disabled={isPending}
                    aria-label={`${nickname}님에게 친구 요청`}
                    aria-describedby={describedBy}
                    onClick={() => act('send')}>
                    {busy('send') ? '보내는 중…' : '친구 요청'}
                </button>
            )}
            {relation === 'SENT' && (
                <button
                    type="button"
                    className={SECONDARY}
                    disabled={isPending}
                    aria-label={`${nickname}님에게 보낸 친구 요청 취소`}
                    aria-describedby={describedBy}
                    onClick={() => act('cancel')}>
                    {busy('cancel') ? '취소하는 중…' : '요청 취소'}
                </button>
            )}
            {relation === 'RECEIVED' && (
                <>
                    <button
                        type="button"
                        className={PRIMARY}
                        disabled={isPending}
                        aria-label={`${nickname}님의 친구 요청 수락`}
                        aria-describedby={describedBy}
                        onClick={() => act('accept')}>
                        {busy('accept') ? '수락하는 중…' : '수락'}
                    </button>
                    <button
                        type="button"
                        className={SECONDARY}
                        disabled={isPending}
                        aria-label={`${nickname}님의 친구 요청 거절`}
                        aria-describedby={describedBy}
                        onClick={() => act('decline')}>
                        {busy('decline') ? '거절하는 중…' : '거절'}
                    </button>
                </>
            )}
        </div>
    )
}
