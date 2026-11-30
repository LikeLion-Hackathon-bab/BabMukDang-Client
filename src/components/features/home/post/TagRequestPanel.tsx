import { useState } from 'react'
import { useAuthStore } from '@/store'
import { useArticleTagAction, useArticleTags } from '@/query'
import type { ArticleTagAction } from '@/query'
import type { ArticleTagResponse } from '@/apis/article'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError } from '@/components/shared/LoadState'

// 태그 수락·거절·해제(게시물 화면). 태그는 처음에 대기 상태라 태그된 사람이 수락해야 식사 기록에 들어간다.
// 태그된 사람: 대기 중이면 수락·거절 카드. 수락한 뒤 태그 해제는 ⋯ 메뉴의 "태그에서 나 빼기"(useMyTagRemoval).
// 글쓴이: 태그한 친구는 머리의 "@이름"으로 보이고, 빼기는 ⋯ > 수정하기에서 한다.
// 여기서는 수락을 기다리는 친구가 있을 때만 한 줄로 알린다(C-POST1, 시니어 디자인 검토).

const DONE_COPY: Record<string, string> = {
    DECLINED: '태그를 거절했어요. 내 식사 기록에 들어가지 않아요.',
    REMOVED: '태그를 해제했어요. 이 식사는 내 기록에서 빠졌어요.',
    WITHDRAWN: '글쓴이가 태그를 뺐어요.'
}

function errorCopy(error: unknown, action: ArticleTagAction): string {
    const { status, code } = apiErrorOf(error)
    if (code === 'TAG_NO_LONGER_FRIEND')
        return '지금은 친구가 아니어서 수락할 수 없어요.'
    if (code === 'TAG_CLOSED') return '이미 끝난 태그예요.'
    if (code === 'TAG_ALREADY_ACCEPTED') return '이미 수락한 태그예요.'
    if (status === 404) return '태그를 찾을 수 없어요. 글이 지워졌을 수 있어요.'
    if (action === 'accept')
        return '수락하지 못했어요. 잠시 후 다시 시도해 주세요.'
    if (action === 'reject')
        return '거절하지 못했어요. 잠시 후 다시 시도해 주세요.'
    return '태그를 풀지 못했어요. 잠시 후 다시 시도해 주세요.'
}

const buttonBase =
    'rounded-12 text-body2-semibold flex min-h-44 flex-1 items-center justify-center px-16 disabled:opacity-50'

export function TagRequestPanel({
    articleId,
    authorId,
    authorUsername
}: {
    articleId: number
    authorId: number
    authorUsername: string
}) {
    const { userId } = useAuthStore()
    const me = Number(userId)
    const { data: tags, error: loadError, refetch } = useArticleTags(articleId)
    const { mutate, isPending } = useArticleTagAction(articleId)
    const [error, setError] = useState<string | null>(null)

    if (!Number.isFinite(me) || me <= 0) return null
    // 404(서버가 아직 태그 API 전이거나 글을 볼 수 없음)는 조용히 숨긴다. 그 밖의 실패는 다시 시도할 수 있게 한다.
    if (!tags) {
        if (!loadError || apiErrorOf(loadError).status === 404) return null
        return (
            <LoadError
                text="태그 정보를 불러오지 못했어요."
                onRetry={() => refetch()}
                className="py-0"
            />
        )
    }

    const run = (tagId: number, action: ArticleTagAction) => {
        if (isPending) return
        if (
            action === 'remove' &&
            !window.confirm(
                me === authorId
                    ? '이 친구를 태그에서 뺄까요?'
                    : '태그를 해제할까요? 이 식사는 내 식사 기록에서 빠져요.'
            )
        )
            return
        setError(null)
        mutate(
            { tagId, action },
            { onError: e => setError(errorCopy(e, action)) }
        )
    }

    const errorLine = error && (
        <p
            role="alert"
            className="text-caption-medium text-gray-6">
            {error}
        </p>
    )

    // 글쓴이: 수락 대기 중인 친구만 한 줄로 알린다
    if (me === authorId) {
        const copy = pendingTagCopy(
            tags.filter(t => t.status === 'PENDING').map(t => t.username)
        )
        if (!copy) return null
        return (
            <p
                role="status"
                className="text-caption-medium text-gray-5 px-4">
                {copy}
            </p>
        )
    }

    // 태그된 사람
    const mine: ArticleTagResponse | undefined = tags.find(
        t => t.memberId === me
    )
    if (!mine) return null

    if (mine.status === 'PENDING') {
        return (
            <section
                aria-label="태그 요청"
                className="shadow-drop-1 rounded-12 flex flex-col gap-12 bg-white p-16">
                <p className="text-body2-medium text-gray-7">
                    {authorUsername}님이 함께 먹은 사람으로 나를 태그했어요.
                    수락하면 내 식사 기록에 들어가요.
                </p>
                <div className="flex gap-8">
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={() => run(mine.tagId, 'reject')}
                        className={`${buttonBase} bg-gray-2 text-gray-7`}>
                        거절
                    </button>
                    <button
                        type="button"
                        disabled={isPending}
                        onClick={() => run(mine.tagId, 'accept')}
                        className={`${buttonBase} bg-primary-500 text-white`}>
                        수락
                    </button>
                </div>
                {errorLine}
            </section>
        )
    }

    // 수락했으면 카드 없이 ⋯ 메뉴의 "태그에서 나 빼기"로 푼다(useMyTagRemoval)
    if (mine.status === 'ACCEPTED') return null

    return (
        <p
            role="status"
            className="text-caption-medium text-gray-5 px-4">
            {DONE_COPY[mine.status]}
        </p>
    )
}

// 수락 대기 한 줄. 한 명이면 이름, 여럿이면 "첫째님 외 N명".
export function pendingTagCopy(names: string[]): string | null {
    if (names.length === 0) return null
    const who =
        names.length === 1
            ? `${names[0]}님이`
            : `${names[0]}님 외 ${names.length - 1}명이`
    return `${who} 수락하면 함께 먹은 기록에 들어가요.`
}

// 태그된 사람이 수락한 태그를 ⋯ 메뉴에서 푼다. 수락한 태그가 없으면 undefined(메뉴에 안 보임).
export function useMyTagRemoval(
    articleId: number,
    authorId: number,
    onError: (message: string) => void
): (() => void) | undefined {
    const { userId } = useAuthStore()
    const me = Number(userId)
    const isViewerTagged = Number.isFinite(me) && me > 0 && me !== authorId
    const { data: tags } = useArticleTags(articleId, isViewerTagged)
    const { mutate, isPending } = useArticleTagAction(articleId)
    const mine = tags?.find(t => t.memberId === me && t.status === 'ACCEPTED')
    if (!isViewerTagged || !mine) return undefined
    return () => {
        if (isPending) return
        if (
            !window.confirm(
                '태그를 해제할까요? 이 식사는 내 식사 기록에서 빠져요.'
            )
        )
            return
        mutate(
            { tagId: mine.tagId, action: 'remove' },
            // 풀리면 게시물 화면의 TagRequestPanel 이 끝난 안내 한 줄을 보인다
            { onError: e => onError(errorCopy(e, 'remove')) }
        )
    }
}
