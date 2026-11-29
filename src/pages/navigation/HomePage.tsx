import { useEffect } from 'react'

import { LogoTextIcon } from '@/assets/icons'
import { useHeader } from '@/hooks'
import { PostCard, PostEmptyView, UploadButton } from '@/components'
import { useGetHomeArticles } from '@/query'
import { HomeRecommendBanner } from '@/components/features/recommend/HomeRecommendBanner'
import { LoadError } from '@/components/shared/LoadState'
import { LoadingSkeleton, PostCardSkeleton } from '@/components/shared/Skeleton'

export function HomePage() {
    const { setLeftElement, hideCenterElement, resetHeader, showRightButton } =
        useHeader()
    // 불러오는 중이나 실패를 "게시물이 없어요"로 보여 주지 않는다(CE-12).
    const {
        data: postListData,
        isLoading,
        error,
        refetch
    } = useGetHomeArticles()
    const postList = postListData?.content ?? []
    useEffect(() => {
        setLeftElement(<LogoTextIcon fillcolor="black" />)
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
            <HomeRecommendBanner />
            {isLoading ? (
                <LoadingSkeleton
                    text="게시물을 불러오는 중…"
                    className="flex flex-col gap-48">
                    <PostCardSkeleton />
                    <PostCardSkeleton />
                </LoadingSkeleton>
            ) : error && postList.length === 0 ? (
                <LoadError
                    text="게시물을 불러오지 못했어요."
                    onRetry={() => refetch()}
                />
            ) : postList.length === 0 ? (
                <PostEmptyView />
            ) : (
                <div className="flex flex-col items-center justify-center gap-48">
                    {/* 삭제 뒤 남은 글이 지운 글의 좋아요 상태를 물려받지 않게 글 id 로(12번 D-F2) */}
                    {postList.map(post => (
                        <PostCard
                            key={post.articleId}
                            post={post}
                            isComment={false}
                        />
                    ))}
                </div>
            )}
            <UploadButton />
        </>
    )
}
