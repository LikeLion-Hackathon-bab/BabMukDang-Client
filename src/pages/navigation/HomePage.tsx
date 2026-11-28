import { useEffect } from 'react'

import { LogoTextIcon } from '@/assets/icons'
import { useHeader } from '@/hooks'
import { PostCard, PostEmptyView, UploadButton } from '@/components'
import { useGetHomeArticles } from '@/query'
import { HomeRecommendBanner } from '@/components/features/recommend/HomeRecommendBanner'

export function HomePage() {
    const { setLeftElement, hideCenterElement, resetHeader, showRightButton } =
        useHeader()
    const { data: postListData } = useGetHomeArticles()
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
            <HomeRecommendBanner />
            {postList.length === 0 ? (
                <PostEmptyView />
            ) : (
                <div className="flex flex-col items-center justify-center gap-48">
                    {/* 삭제 뒤 남은 글이 지운 글의 좋아요 상태를 물려받지 않게 글 id 로(12번 D-F2) */}
                    {postList.map(post => (
                        <PostCard
                            key={post.articleId}
                            post={{ ...post, mealTime: String(post.mealTime) }}
                            isComment={false}
                        />
                    ))}
                </div>
            )}
            <UploadButton />
        </>
    )
}
