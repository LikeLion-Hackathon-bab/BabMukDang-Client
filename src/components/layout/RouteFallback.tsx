import { useLayoutEffect } from 'react'

import {
    AnnouncementCardSkeleton,
    ListRowSkeleton,
    MeetingCardSkeleton,
    NotificationRowSkeleton,
    ProfileSectionSkeleton,
    SkeletonBlock
} from '@/components/shared/Skeleton'
import { hidesHeader } from '@/lib/routeChrome'
import { useHeaderStore } from '@/store/headerStore'

// 머리줄 왼쪽 뒤로 버튼이 없는 탭 화면. 받는 동안에도 같은 모양이어야 버튼이 보였다 사라지지 않는다.
const TAB_ROOTS = ['/matching']

/**
 * 화면 코드(지연 로딩 청크)를 받는 동안 Layout 안에 그리는 가벼운 뼈대(PF-03).
 * - 글자를 그리지 않는다. 글자를 그리면 그 글자의 웹 글꼴 조각을 바로 받기 시작해서,
 *   느린 망에서 화면 코드·데이터와 대역을 나눠 실제 내용이 오히려 1초 늦어졌다(측정).
 *   그래서 하단 탭(글자 있음)도 화면이 그려진 뒤에 그리고(Layout ContentShown), 회색 뼈대와 머리줄 아이콘만 먼저 보인다.
 * - 화면 읽기 프로그램용 안내 글자는 시스템 글꼴로 둔다(웹 글꼴을 받지 않게).
 * - 0.15초 안에 끝나면 보이지 않는다(skeleton-delay). 자주 바로 들어오는 화면만 그 모양을 따른다.
 */
export function RouteFallback({ pathname }: { pathname: string }) {
    useLayoutEffect(() => {
        if (!TAB_ROOTS.includes(pathname)) return
        useHeaderStore.getState().hideLeftButton()
        return () => {
            // 화면이 들어와 이어받았으면 그대로 둔다(같은 값). 다른 곳으로 갔으면 기본으로 되돌린다
            if (window.location.pathname !== pathname)
                useHeaderStore.getState().resetHeader()
        }
    }, [pathname])
    // 가입·조율방 화면은 각자 틀이 따로 있어 빈 바탕만 둔다
    const bare =
        hidesHeader(pathname) &&
        pathname !== '/profile' &&
        pathname !== '/meeting'
    return (
        <div
            role="status"
            className={
                bare
                    ? 'skeleton-delay w-full'
                    : pathname === '/profile'
                      ? 'skeleton-delay flex w-full flex-col'
                      : 'skeleton-delay flex w-full flex-col gap-16 pt-20'
            }>
            <span
                className="sr-only"
                style={{ fontFamily: 'sans-serif' }}>
                화면을 불러오는 중…
            </span>
            {bare ? null : pathname === '/profile' ? (
                <ProfileSectionSkeleton />
            ) : pathname === '/meeting' ? (
                <>
                    <SkeletonBlock className="h-28 w-120" />
                    <MeetingCardSkeleton />
                </>
            ) : pathname === '/matching' ? (
                <AnnouncementCardSkeleton />
            ) : pathname === '/noti' ? (
                <NotificationRowSkeleton />
            ) : (
                <>
                    <SkeletonBlock className="h-24 w-1/2" />
                    <ListRowSkeleton rows={4} />
                </>
            )}
        </div>
    )
}
