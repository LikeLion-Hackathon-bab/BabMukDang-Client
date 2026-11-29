import { useEffect, useState } from 'react'

import { useHeader } from '@/hooks'
import { useBlocks, useUnblockMember } from '@/query/reportQuery'
import type { BlockedMember } from '@/apis/report'
import { ConfirmDialog } from '@/components/shared/SheetDialog'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { formatReportDate } from '@/lib/reportCopy'
import { useNoticeStore } from '@/store/noticeStore'

// 설정 > 차단한 회원. 줄마다 해제(확인 → DELETE → 목록 다시 받기)
export function BlockedMembersPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('차단한 회원')
        return () => resetHeader()
    }, [])
    const { data, isLoading, isError, refetch } = useBlocks()
    const { mutate: unblock, isPending } = useUnblockMember()
    const show = useNoticeStore(state => state.show)
    const [target, setTarget] = useState<BlockedMember | null>(null)
    const [error, setError] = useState<string | null>(null)
    const list = data?.data ?? []

    const close = () => {
        setTarget(null)
        setError(null)
    }
    const confirm = () => {
        if (!target || isPending) return
        const name = target.username
        unblock(target.memberId, {
            onSuccess: () => {
                close()
                show(`${name}님 차단을 풀었어요.`)
            },
            onError: () =>
                setError('차단을 풀지 못했어요. 잠시 후 다시 시도해 주세요.')
        })
    }

    if (isLoading) return <LoadingText text="차단한 회원을 불러오는 중…" />
    if (isError && !data)
        return (
            <LoadError
                text="차단한 회원을 불러오지 못했어요."
                onRetry={() => refetch()}
            />
        )

    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            {list.length === 0 ? (
                <div className="flex flex-col items-center gap-8 px-20 py-60 text-center">
                    <p className="text-body1-semibold text-gray-7">
                        차단한 회원이 없어요.
                    </p>
                    <p className="text-body2-medium text-gray-5 break-keep">
                        회원 프로필의 ⋮ 버튼에서 차단할 수 있어요.
                    </p>
                </div>
            ) : (
                <ul aria-label="차단한 회원 목록">
                    {list.map(member => (
                        <li
                            key={member.memberId}
                            className="border-gray-2 flex min-h-64 items-center gap-12 border-b px-20 py-8">
                            <Avatar
                                url={member.profileImageUrl}
                                name={member.username}
                            />
                            <div className="flex min-w-0 flex-1 flex-col">
                                <span className="text-body1-semibold break-words text-black">
                                    {member.username}
                                </span>
                                <span className="text-caption-regular text-gray-5">
                                    {formatReportDate(member.blockedAt)} 차단
                                </span>
                            </div>
                            <button
                                type="button"
                                aria-label={`${member.username}님 차단 해제`}
                                onClick={() => setTarget(member)}
                                className="border-gray-2 text-body2-semibold text-gray-7 min-h-44 shrink-0 rounded-full border px-16">
                                해제
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {target && (
                <ConfirmDialog
                    title={`${target.username}님 차단을 풀까요?`}
                    description="차단을 풀면 다시 서로의 글과 댓글이 보여요."
                    confirmText="차단 해제"
                    pending={isPending}
                    error={error}
                    onConfirm={confirm}
                    onClose={close}
                />
            )}
        </div>
    )
}

export function Avatar({ url, name }: { url: string | null; name: string }) {
    const [failed, setFailed] = useState(false)
    if (url && !failed)
        return (
            <img
                src={url}
                alt=""
                onError={() => setFailed(true)}
                className="bg-gray-2 size-40 shrink-0 rounded-full object-cover"
            />
        )
    return (
        <span
            aria-hidden="true"
            className="bg-gray-2 text-body2-semibold text-gray-6 flex size-40 shrink-0 items-center justify-center rounded-full">
            {name.slice(0, 1)}
        </span>
    )
}
