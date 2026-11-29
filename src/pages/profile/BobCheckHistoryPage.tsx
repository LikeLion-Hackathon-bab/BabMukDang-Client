import { useHeader } from '@/hooks'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useGetMyArticles } from '@/query/articlesQuery'
import { ArticleSummaryResponse } from '@/apis/dto'
import { EmptyViewIcon } from '@/assets/icons'

export function BobCheckHistoryPage() {
    const { setTitle, resetHeader } = useHeader()
    const { data: articles, isLoading, error } = useGetMyArticles()
    const queryClient = useQueryClient()
    const list = articles?.data.content ?? []
    useEffect(() => {
        setTitle('지난 밥 인증 내역')
        return () => {
            resetHeader()
        }
    }, [])
    // 빈 상태·오류(19번 V4, 20번 BV7)
    if (isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                밥 인증 내역을 불러오는 중…
            </p>
        )
    if (error)
        return (
            <button
                type="button"
                className="rounded-12 text-body2-semibold text-gray-7 mt-40 min-h-44 w-full bg-white px-16"
                onClick={() =>
                    queryClient.invalidateQueries({ queryKey: ['myArticles'] })
                }>
                밥 인증 내역을 불러오지 못했어요. 다시 불러오기
            </button>
        )
    if (list.length === 0)
        return (
            <div
                role="status"
                className="flex flex-col items-center gap-10 py-80">
                <EmptyViewIcon aria-hidden="true" />
                <span className="text-body1-semibold text-gray-5 text-center break-keep">
                    아직 밥 인증 내역이 없어요
                </span>
                <span className="text-caption-medium text-gray-5 text-center break-keep">
                    홈에서 먹은 밥을 올려 보세요.
                </span>
            </div>
        )
    return (
        <div className="grid grid-cols-3 justify-items-center gap-12 pt-20">
            {articles?.data.content.map((article, index) => {
                const date = formatDate(article.createdAt)
                const prevDate =
                    index > 0
                        ? formatDate(
                              articles?.data.content[index - 1].createdAt
                          )
                        : ''
                return (
                    <BobCheckHistoryItem
                        key={article.articleId}
                        article={article}
                        showDate={date !== prevDate}
                    />
                )
            })}
        </div>
    )
}

function BobCheckHistoryItem({
    article,
    showDate
}: {
    article: ArticleSummaryResponse
    showDate: boolean
}) {
    const date = formatDate(article.createdAt)
    return (
        <div className="rounded-12 bg-gray-3 relative aspect-square w-full max-w-110 overflow-hidden">
            {article.imageUrl && (
                <img
                    loading="lazy"
                    decoding="async"
                    className="rounded-12 h-full w-full object-cover"
                    src={article.imageUrl}
                    alt={`${date} 밥 인증 사진`}
                />
            )}
            {/* badge_date */}
            {showDate && (
                <div className="bg-gray-1 absolute top-10 left-10 flex items-center justify-center rounded-full px-8 py-3">
                    <span className="text-caption-10 text-gray-7">{date}</span>
                </div>
            )}
        </div>
    )
}

const formatDate = (date: string) => {
    const [_, month, day] = date.split('T')[0].split('-')
    return `${month}/${day}`
}
