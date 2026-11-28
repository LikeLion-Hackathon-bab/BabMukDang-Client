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
                    {postList.map((post, index) => (
                        <PostCard
                            key={index}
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
