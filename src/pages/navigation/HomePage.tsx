import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { LogoTextIcon } from '@/assets/icons'
import { useHeader } from '@/hooks'
import { PostCard, PostEmptyView, UploadButton } from '@/components'
import { useGetHomeArticles } from '@/query'
import { HomeRecommendBanner } from '@/components/features/recommend/HomeRecommendBanner'
import { ActiveRoomBar } from '@/components/features/home/ActiveRoomBar'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { LoadingSkeleton, PostCardSkeleton } from '@/components/shared/Skeleton'
import { PullRefreshIndicator } from '@/components/features/home/PullRefreshIndicator'
import { setPullIndicator } from '@/components/features/home/pullIndicatorStore'
import { usePullToRefresh, type PullPhase } from '@/hooks/usePullToRefresh'
import { useGetMyProfileDetail } from '@/query/profileQuery'
import {
    mealLabel,
    menuAvoidOf,
    menusFor,
    pickNextMenu,
    readMenuPick,
    saveMenuPick,
    type MenuPick
} from '@/lib/pullRefresh'
import { TAB_RESELECT_EVENT } from '@/components/layout/tabReselect'

// 첫 사진이 이만큼 안 오면 기다리지 않고 나머지 사진도 받는다(망이 멈춘 경우)
const FIRST_PHOTO_WAIT_MS = 8_000

export function HomePage() {
    const { setLeftElement, hideCenterElement, resetHeader, showRightButton } =
        useHeader()
    // 불러오는 중이나 실패를 "게시물이 없어요"로 보여 주지 않는다(CE-12).
    const {
        posts: postList,
        isLoading,
        error,
        refetch,
        hasNextPage,
        fetchNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        isFetching
    } = useGetHomeArticles()
    // 목록 끝이 화면에 들어오면 다음 10건을 불러온다. 실패하면 자동으로 다시 부르지 않고 버튼을 보여 준다.
    // 첫 카드 사진을 먼저 받는다(C-PF7). 2번째 이후 카드 사진도 lazy 지만 브라우저가 미리 받는 거리 안이라
    // 첫 사진과 같이 내려받으며 대역을 나눴다. 느린 4G 에서 첫 사진(LCP)이 몇 초씩 늦었다.
    // 첫 사진이 오거나(실패 포함) 일정 시간이 지나면 나머지 사진을 받는다.
    const [firstPhotoDone, setFirstPhotoDone] = useState(false)
    const settleFirstPhoto = useCallback(() => setFirstPhotoDone(true), [])
    useEffect(() => {
        if (firstPhotoDone) return
        const timer = window.setTimeout(settleFirstPhoto, FIRST_PHOTO_WAIT_MS)
        return () => window.clearTimeout(timer)
    }, [firstPhotoDone, settleFirstPhoto])
    const moreRef = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const el = moreRef.current
        // 전체 다시 불러오기(글 삭제 뒤 등) 중에는 부르지 않는다. 다음 쪽 요청이 그 요청을 취소해 지운 글이 남았다.
        if (!el || !hasNextPage || isFetching || isFetchNextPageError) return
        if (typeof IntersectionObserver === 'undefined') return
        const observer = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting)) fetchNextPage()
            },
            // 홈은 <main> 안에서 스크롤된다. 그 영역 기준으로 끝에 닿기 조금 전에 부른다.
            { root: el.closest('main'), rootMargin: '200px' }
        )
        observer.observe(el)
        return () => observer.disconnect()
    }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
    // 당겨서 새로고침(C-PTR1). 당기기 시작할 때 다음 메뉴를 골라 안내에 보이고,
    // 새로고침하면 그 메뉴가 위 배너의 "오늘 ○○ 어때요?"에 남는다.
    const contentRef = useRef<HTMLDivElement>(null)
    // 내 알레르기·못 먹는 것에 걸리는 메뉴는 권하지 않는다(E-02). 못 받으면 메뉴 없이 묻는다.
    // 받는 동안은 배너 글을 비워 둔다. "뭐 먹을까요?"를 먼저 보였다가 메뉴로 바꾸면 글이 한 번 튄다
    const { data: profileDetail, isPending: profilePending } =
        useGetMyProfileDetail()
    const safeMenus = useMemo(
        () =>
            profileDetail?.data
                ? menusFor(menuAvoidOf(profileDetail.data))
                : [],
        [profileDetail]
    )
    const safeMenusRef = useRef(safeMenus)
    safeMenusRef.current = safeMenus
    const [savedMenu, setMenu] = useState<MenuPick | null>(() => readMenuPick())
    // 지난번에 고른 메뉴라도 지금 걸리면(프로필을 고쳤거나 아직 못 받음) 보이지 않는다
    const menu =
        savedMenu && safeMenus.some(m => m.id === savedMenu.id)
            ? savedMenu
            : null
    const nextMenuRef = useRef<MenuPick | null>(null)
    const [meal, setMeal] = useState(() => mealLabel(new Date().getHours()))
    const [announce, setAnnounce] = useState('')
    // 배너 메뉴. 고르는 함수가 다시 만들어지지 않게 ref 로도 들고 있는다(바꾸는 곳은 onRefresh 한 곳)
    const menuRef = useRef(menu)
    const nextTimer = useRef(0)
    const pullPhase = useRef<PullPhase>('idle')
    const prepareNext = useCallback(() => {
        // 지금 배너 메뉴와 방금 안내에 보인 메뉴는 다시 고르지 않는다
        const next = pickNextMenu(
            [menuRef.current?.id, nextMenuRef.current?.id],
            Math.random,
            safeMenusRef.current
        )
        nextMenuRef.current = next
        // 안내만 다시 그린다(홈 목록은 그대로)
        setPullIndicator({
            menu: next,
            meal: mealLabel(new Date().getHours())
        })
    }, [])
    const onRefresh = useCallback(async () => {
        if (!nextMenuRef.current) prepareNext()
        const picked = nextMenuRef.current
        setAnnounce('')
        const result = await refetch()
        // 고를 메뉴가 없으면(전부 걸림) 배너는 메뉴 없이 묻는다
        menuRef.current = picked
        setMenu(picked)
        if (picked) {
            setMeal(mealLabel(new Date().getHours()))
            saveMenuPick(picked)
        }
        setAnnounce(
            result.isError
                ? '밥 인증을 새로 불러오지 못했어요.'
                : '밥 인증을 새로 불러왔어요.'
        )
    }, [refetch, prepareNext])
    const { refresh, isRefreshing } = usePullToRefresh(contentRef, onRefresh, {
        // 다음 메뉴는 당기기 전에 미리 골라 사진까지 받아 둔다. 당기는 첫 순간에 아무것도 새로 그리지 않게(C-PTR2)
        // 놓은 뒤 안내가 사라지고 나서(0.5초) 바꾼다. 그 사이에 다시 당기면 바꾸지 않는다.
        onPhase: phase => {
            setPullIndicator({ phase })
            window.clearTimeout(nextTimer.current)
            if (phase === 'idle')
                nextTimer.current = window.setTimeout(() => {
                    if (!isRefreshing() && pullPhase.current === 'idle')
                        prepareNext()
                }, 500)
            pullPhase.current = phase
        }
    })
    useEffect(() => {
        // 홈을 떠날 때 새로고침 중이었어도 새 화면은 처음 상태에서 시작한다
        setPullIndicator({ phase: 'idle' })
        prepareNext()
        return () => window.clearTimeout(nextTimer.current)
    }, [prepareNext])
    // 프로필을 받으면(또는 알레르기를 고치면) 걸리는 메뉴를 빼고 다시 고른다
    useEffect(() => {
        if (!safeMenus.some(m => m.id === menuRef.current?.id))
            menuRef.current = null
        if (!safeMenus.some(m => m.id === nextMenuRef.current?.id))
            nextMenuRef.current = null
        if (!isRefreshing()) prepareNext()
    }, [safeMenus, prepareNext, isRefreshing])
    // 당기기가 어려운 사람을 위한 다른 방법: 홈에서 아래 '홈' 탭을 다시 누르면 맨 위로 가서 새로고침한다(WCAG 2.5.7)
    useEffect(() => {
        const onReselect = (e: Event) => {
            if ((e as CustomEvent<string>).detail !== '/') return
            // 이미 불러오는 중이면 안내 메뉴를 바꾸지 않는다(끝난 뒤 배너와 달라짐)
            if (isRefreshing()) return
            const main = contentRef.current?.closest('main')
            main?.scrollTo({ top: 0 })
            void refresh()
        }
        window.addEventListener(TAB_RESELECT_EVENT, onReselect)
        return () => window.removeEventListener(TAB_RESELECT_EVENT, onReselect)
    }, [refresh, isRefreshing])
    useEffect(() => {
        // 홈 머리에는 시안대로 글자 로고만 둔다. 화면낭독기는 로고를 "밥먹댕" 이미지로 읽는다(HD-01)
        setLeftElement(
            <LogoTextIcon
                fillcolor="black"
                role="img"
                aria-label="밥먹댕"
            />
        )
        hideCenterElement()
        showRightButton()
        return () => {
            resetHeader()
        }
    }, [])
    return (
        <>
            {/* 머리 영역에 로고만 있어 화면 제목은 화면낭독기용으로 둔다(A5) */}
            <h1 className="sr-only">홈</h1>
            <p
                role="status"
                className="sr-only">
                {announce}
            </p>
            {/* 당기는 동안 이 묶음만 내려간다. 고정(fixed) 버튼은 transform 안에 두면 같이 움직여서 밖에 둔다 */}
            <div
                ref={contentRef}
                className="ptr-content relative">
                <PullRefreshIndicator />
                {/* 약속을 정하는 중인 대기실이 있으면 맨 위에서 바로 돌아간다(B-04) */}
                <ActiveRoomBar />
                <HomeRecommendBanner
                    menu={menu}
                    meal={meal}
                    pending={profilePending}
                />
                {isLoading ? (
                    <LoadingSkeleton
                        text="밥 인증을 불러오는 중…"
                        className="flex flex-col gap-48">
                        <PostCardSkeleton />
                        <PostCardSkeleton />
                    </LoadingSkeleton>
                ) : error && postList.length === 0 ? (
                    <LoadError
                        text="밥 인증을 불러오지 못했어요."
                        onRetry={() => refetch()}
                    />
                ) : postList.length === 0 ? (
                    <PostEmptyView />
                ) : (
                    <div className="flex flex-col items-center justify-center gap-48">
                        {/* 삭제 뒤 남은 글이 지운 글의 좋아요 상태를 물려받지 않게 글 id 로(12번 D-F2) */}
                        {postList.map((post, i) => (
                            <PostCard
                                key={post.articleId}
                                post={post}
                                isComment={false}
                                priority={i === 0}
                                deferImage={i > 0 && !firstPhotoDone}
                                onImageSettled={
                                    i === 0 ? settleFirstPhoto : undefined
                                }
                            />
                        ))}
                        {hasNextPage && (
                            <div
                                ref={moreRef}
                                className="w-full">
                                {isFetchingNextPage ? (
                                    <LoadingText text="밥 인증을 더 불러오는 중…" />
                                ) : isFetchNextPageError ? (
                                    <LoadError
                                        text="밥 인증을 더 불러오지 못했어요."
                                        onRetry={() => {
                                            if (!isFetching) fetchNextPage()
                                        }}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        className="text-body2-semibold text-gray-7 min-h-44 w-full py-12 text-center"
                                        disabled={isFetching}
                                        onClick={() => fetchNextPage()}>
                                        밥 인증 더 보기
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
            <UploadButton />
        </>
    )
}
