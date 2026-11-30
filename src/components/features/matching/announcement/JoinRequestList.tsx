import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { PostResponse } from '@/apis/dto'
import type { JoinRequestDecision } from '@/apis/announcement'
import { useDecideJoinRequest, useGetJoinRequests } from '@/query'
import { springReasonCopy } from '@/lib/serverCopy'
import { ProfileDefaultIcon } from '@/assets/icons'
import { LoadError, LoadingText } from '@/components/shared/LoadState'

// E2E-12 승인제 공고의 참가 신청 목록(작성자만). 승인하면 인원에 들어가고, 거절하면 신청자에게 알림이 간다.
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
        setNotice(
            decision === 'approve'
                ? `${name}님을 승인하는 중…`
                : `${name}님의 신청을 거절하는 중…`
        )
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
                <p className="text-caption-medium text-gray-5">
                    아직 들어온 신청이 없어요.
                </p>
            ) : (
                <ul className="flex max-h-160 flex-col gap-8 overflow-y-auto">
                    {list.map(r => {
                        const busy =
                            isPending && variables?.requestId === r.requestId
                        return (
                            <li
                                key={r.requestId}
                                className="flex items-center gap-8">
                                {r.profileImageUrl ? (
                                    <img
                                        src={r.profileImageUrl}
                                        alt=""
                                        className="size-24 shrink-0 rounded-full"
                                    />
                                ) : (
                                    <ProfileDefaultIcon className="size-24 shrink-0" />
                                )}
                                <span className="text-body2-medium min-w-0 flex-1 break-words break-keep">
                                    {r.name}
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
                                    className="rounded-6 text-caption-medium bg-primary-main min-h-32 px-10 text-white disabled:opacity-40">
                                    {busy ? '처리 중…' : '승인'}
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
            {notice && (
                <p
                    role="status"
                    className="text-caption-medium text-gray-6 break-keep">
                    {notice}
                </p>
            )}
        </section>
    )
}
