import { useState } from 'react'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { useQueryClient } from '@tanstack/react-query'
import type { PostResponse } from '@/apis/dto'
import type { JoinRequestDecision } from '@/apis/announcement'
import { useDecideJoinRequest, useGetJoinRequests } from '@/query'
import { springReasonCopy } from '@/lib/serverCopy'
import { ProfileDefaultIcon } from '@/assets/icons'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { joinRequestSummary } from './joinRequestSummary'
import { EmptyState } from '@/components/shared/EmptyState'

// E2E-12 승인제 공고의 참가 신청 목록(작성자만). 승인하면 인원에 들어가고, 거절하면 신청자에게 알림이 간다.
// 고르기 쉽게 이름 아래에 지난 밥약 수와 소개를, 친구면 '친구' 표시를 보인다(N-B7). 모두 프로필에 이미 공개된 정보다.
export function JoinRequestList({
    announcement
}: {
    announcement: PostResponse
}) {
    const cache = useQueryClient()
    const open = !announcement.status || announcement.status === 'OPEN'
    const requests = useGetJoinRequests(announcement.postId, true)
    const [notice, setNotice] = useState('')
    const refresh = () => {
        cache.invalidateQueries({ queryKey: ['announcements'] })
        cache.invalidateQueries({
            queryKey: ['joinRequests', announcement.postId]
        })
    }
    const { mutate, isPending, variables } = useDecideJoinRequest(
        () => refresh(),
        error => {
            setNotice(
                springReasonCopy(error) ||
                    '신청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
            refresh()
        }
    )
    const decide = (
        requestId: number,
        decision: JoinRequestDecision,
        name: string
    ) => {
        if (isPending) return
        setNotice('')
        mutate(
            { announcementId: announcement.postId, requestId, decision },
            {
                onSuccess: () =>
                    setNotice(
                        decision === 'approve'
                            ? `${name}님이 참여했어요.`
                            : `${name}님의 신청을 거절했어요.`
                    )
            }
        )
    }
    const list = requests.data ?? []
    return (
        <section
            aria-labelledby="join-requests-title"
            className="rounded-12 flex w-full flex-col gap-8 bg-white px-12 py-10">
            <h2
                id="join-requests-title"
                className="text-body2-semibold text-gray-8">
                참가 신청{' '}
                {requests.data ? list.length : (announcement.pendingCount ?? 0)}
            </h2>
            {!open && (
                <p className="text-caption-medium text-gray-6 break-keep">
                    모집이 끝나 더는 승인할 수 없어요.
                </p>
            )}
            {requests.isLoading ? (
                <LoadingText text="신청을 불러오는 중…" />
            ) : requests.isError && !requests.data ? (
                <LoadError
                    text="신청을 불러오지 못했어요."
                    onRetry={() => requests.refetch()}
                />
            ) : list.length === 0 ? (
                <EmptyState
                    size="inline"
                    className="items-start text-left"
                    title="아직 들어온 신청이 없어요."
                />
            ) : (
                <ul className="flex max-h-160 flex-col gap-8 overflow-y-auto">
                    {list.map(r => {
                        const busy =
                            isPending && variables?.requestId === r.requestId
                        const summary = joinRequestSummary(r)
                        return (
                            <li
                                key={r.requestId}
                                className="flex items-center gap-8">
                                {r.profileImageUrl ? (
                                    <img
                                        src={r.profileImageUrl}
                                        alt=""
                                        className="size-32 shrink-0 rounded-full"
                                    />
                                ) : (
                                    <ProfileDefaultIcon className="size-32 shrink-0" />
                                )}
                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-body2-medium flex items-center gap-4 break-words break-keep">
                                        {r.name}
                                        {r.friend && (
                                            <span className="text-caption-medium text-primary-700 bg-primary-100 shrink-0 rounded-full px-6 py-1">
                                                친구
                                            </span>
                                        )}
                                    </span>
                                    {summary && (
                                        <span className="text-caption-medium text-gray-6 line-clamp-2 break-words break-keep">
                                            {summary}
                                        </span>
                                    )}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`${r.name}님 신청 거절`}
                                    disabled={!open || isPending}
                                    onClick={() =>
                                        decide(r.requestId, 'reject', r.name)
                                    }
                                    className="rounded-6 text-caption-medium border-gray-3 text-gray-7 min-h-32 border px-10 disabled:opacity-40">
                                    거절
                                </button>
                                <button
                                    type="button"
                                    aria-label={`${r.name}님 신청 승인`}
                                    disabled={!open || isPending}
                                    onClick={() =>
                                        decide(r.requestId, 'approve', r.name)
                                    }
                                    className="rounded-6 text-caption-medium bg-primary-700 min-h-32 px-10 text-white disabled:opacity-40">
                                    {busy ? '처리 중…' : '승인'}
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
            {/* 승인·거절 결과는 목록 안에 남기지 않고 잠깐 뜨는 토스트로 알린다(aria-live).
                목록에 남기면 거절 뒤 '아직 들어온 신청이 없어요'와 두 문장이 겹쳐 보였다 */}
            <ActionToast
                message={notice || null}
                onClose={() => setNotice('')}
            />
        </section>
    )
}
