import { useEffect, useRef, useState } from 'react'
import { LoadError } from '@/components/shared/LoadState'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pollWhileOnline } from '@/lib/networkStatus'
import { learnedSwipe, takeSwipeHint } from '@/lib/swipeHint'

import { SwipeableCard } from '@/components/features/home/noti/SwipeableCard'
import { NotiEmptyState } from '@/components/features/home/noti/NotiEmptyState'
import { useUnreadNotificationCount } from '@/hooks'
import {
    deleteNotification,
    getNotifications,
    type NotificationItem
} from '@/apis/notification'

import { RelativeTime } from '@/components/shared/RelativeTime'
import {
    useMarkAllNotificationsRead,
    useOpenNotification
} from './useOpenNotification'
import { NotificationKindIcon } from './NotificationKindIcon'
import { notificationKind } from './notificationKinds'
import {
    LoadingSkeleton,
    NotificationRowSkeleton
} from '@/components/shared/Skeleton'

// SCR-25 알림: 서비스 활동 알림 카드 목록(왼쪽으로 밀어 삭제, 누르면 읽음 처리 후 관련 화면).
export function NotificationFeed() {
    const queryClient = useQueryClient()
    const list = useQuery({
        queryKey: ['notifications', 'ALARM'],
        queryFn: () => getNotifications('ALARM'),
        refetchInterval: pollWhileOnline(5000),
        // 숨어 있는 동안은 묻지 않으므로 돌아오면 바로 한 번 받는다(ST-09). 알림함에 들어올 때도 늘 새로 받는다(C-SP3)
        refetchOnWindowFocus: true,
        staleTime: 0
    })
    const remove = useMutation({
        mutationFn: deleteNotification,
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })
    const open = useOpenNotification()
    const readAll = useMarkAllNotificationsRead()
    // 헤더 배지와 같은 수를 보여 준다. 목록은 최근 50개까지라 배지 수가 더 정확하다.
    const unreadCount = useUnreadNotificationCount()
    // 밀어서 지우기 안내(C-QA14). 알림이 있을 때 한 번 정하고, 밀어서 열면 바로 감춘다
    const hasItems = (list.data?.length ?? 0) > 0
    const [hint, setHint] = useState<boolean | null>(null)
    useEffect(() => {
        if (hasItems && hint === null) setHint(takeSwipeHint())
    }, [hasItems, hint])
    const onReveal = () => {
        if (!hint) return
        learnedSwipe()
        setHint(false)
    }

    if (list.isLoading)
        return (
            <LoadingSkeleton text="알림을 불러오는 중…">
                <NotificationRowSkeleton />
            </LoadingSkeleton>
        )
    if (list.isError)
        return (
            <LoadError
                text="알림을 불러오지 못했어요."
                onRetry={() => list.refetch()}
            />
        )
    const items = list.data ?? []
    if (items.length === 0)
        return (
            <div className="py-40">
                <NotiEmptyState className="h-full pt-0 pb-90" />
            </div>
        )
    const unreadIds = items.filter(n => !n.read).map(n => n.id)
    // 화면이 받은 목록의 마지막(가장 큰) id. 이 뒤에 온 알림은 모두 읽음에서 빠진다.
    const upToId = Math.max(...items.map(n => n.id))
    const shownUnread = Math.max(unreadCount, unreadIds.length)
    return (
        <>
            <div className="flex min-h-44 flex-row items-center justify-between px-20">
                <p
                    className="text-caption-medium text-gray-5"
                    aria-live="polite">
                    {shownUnread > 0
                        ? `읽지 않은 알림 ${shownUnread}개`
                        : '모든 알림을 읽었어요'}
                </p>
                {shownUnread > 0 && (
                    <button
                        type="button"
                        disabled={readAll.isPending}
                        onClick={() => readAll.mutate({ unreadIds, upToId })}
                        className="text-caption-medium text-primary-700 -mr-8 min-h-44 px-8 disabled:opacity-60">
                        모두 읽음
                    </button>
                )}
            </div>
            {hint && (
                <p className="text-caption-medium text-gray-5 px-20 pb-8">
                    알림을 왼쪽으로 밀면 지울 수 있어요.
                </p>
            )}
            {readAll.isError && (
                <p
                    role="alert"
                    className="px-20 pb-8">
                    알림을 모두 읽음으로 바꾸지 못했어요. 다시 눌러 주세요.
                </p>
            )}
            <ul
                className="flex flex-col"
                aria-label="알림 목록">
                {open.isError && (
                    <p
                        role="alert"
                        className="px-20 py-8">
                        화면을 열지 못했어요. 다시 눌러 주세요.
                    </p>
                )}
                {remove.isError && (
                    <p
                        role="alert"
                        className="px-20 py-8">
                        알림을 삭제하지 못했어요. 다시 밀어서 삭제해 주세요.
                    </p>
                )}
                {items.map((noti, i) => (
                    <li key={noti.id}>
                        <SwipeableCard
                            onDelete={() => remove.mutate(noti.id)}
                            deleteLabel={`${noti.title} 알림 삭제하기`}
                            peek={hint === true && i === 0}
                            onReveal={onReveal}>
                            <NotificationCard
                                noti={noti}
                                disabled={open.isPending}
                                opening={
                                    open.isPending &&
                                    open.variables?.id === noti.id
                                }
                                onClick={() => open.mutate(noti)}
                            />
                        </SwipeableCard>
                    </li>
                ))}
            </ul>
        </>
    )
}

function NotificationCard({
    noti,
    disabled,
    opening,
    onClick
}: {
    noti: NotificationItem
    disabled: boolean
    /** 대기실 입장처럼 기다려야 열리는 알림을 여는 중 */
    opening: boolean
    onClick: () => void
}) {
    // SwipeableCard 는 같은 카드 위에서 mousedown→mouseup 으로 끝나므로, 밀어서 삭제하는 동작이
    // click 으로도 잡혀 화면이 이동해 버린다. 누른 위치에서 8px 넘게 움직였으면 click 을 무시한다.
    const downX = useRef<number | null>(null)
    const action = notificationKind(noti.type, noti.url).action
    // 분홍 바탕(Primary/200)에서 Gray/5 는 4.16:1 이라 안 읽은 카드만 한 단계 진하게(4.5:1 이상)
    const sub = noti.read ? 'text-gray-5' : 'text-gray-6'
    const link = noti.read ? 'text-primary-700' : 'text-primary-800'
    return (
        <button
            type="button"
            disabled={disabled}
            onMouseDown={e => (downX.current = e.clientX)}
            onTouchStart={e => (downX.current = e.touches[0]?.clientX ?? null)}
            onClick={e => {
                const start = downX.current
                downX.current = null
                if (start !== null && Math.abs(e.clientX - start) > 8) return
                onClick()
            }}
            aria-busy={opening || undefined}
            aria-label={`${noti.read ? '' : '읽지 않음, '}${noti.title}, ${noti.body}${noti.url ? `, ${action}` : ''}`}
            // 시안 1232:25612: 안 읽은 알림은 Primary/200 바탕, 읽은 알림은 화면 바탕(Gray/1)과 같은 색. 카드 사이 선 없음.
            className={`flex w-full flex-col gap-10 px-20 py-16 text-left disabled:opacity-60 ${
                noti.read ? 'bg-gray-1' : 'bg-primary-200'
            }`}>
            <span className="flex w-full flex-row items-center justify-between gap-8">
                <span className="flex min-w-0 flex-row items-center gap-8">
                    <NotificationKindIcon
                        type={noti.type}
                        read={noti.read}
                    />
                    <span className="text-body1-semibold text-gray-7 min-w-0 break-keep">
                        {noti.title}
                    </span>
                </span>
                <span className={`text-caption-medium shrink-0 ${sub}`}>
                    <RelativeTime value={noti.createdAt} />
                </span>
            </span>
            <span className={`text-caption-medium w-full break-keep ${sub}`}>
                {noti.body}
            </span>
            {noti.url && (
                <span
                    aria-hidden={!opening}
                    role={opening ? 'status' : undefined}
                    className={`text-caption-medium ${link}`}>
                    {opening ? '여는 중…' : `${action} ›`}
                </span>
            )}
        </button>
    )
}
