import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { PhotoImg } from '@/components/shared/PhotoImg'
import { ArticleSummaryResponse } from '@/apis/dto'
import { EmptyState } from '@/components/shared/EmptyState'

export function FriendProfileSection({
    friends,
    completedMeetings,
    uncompletedMeetings,
    articles,
    articlesState = 'ready',
    onRetryArticles
}: {
    friends: number | null
    completedMeetings: number | null
    uncompletedMeetings: number | null
    articles: ArticleSummaryResponse[]
    // 밥 인증 내역을 불러오는 중·실패를 빈 칸과 구별한다(CE-24).
    articlesState?: 'loading' | 'error' | 'ready'
    onRetryArticles?: () => void
}) {
    return (
        <section className="flex flex-col gap-10 pt-10">
            {/* 친구, 밥약 관리 버튼 */}
            <div className="flex w-full justify-between gap-12">
                <button className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        친구
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {friends ?? '-'}
                    </span>
                </button>
                <button className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        지난 밥약
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {completedMeetings ?? '-'}
                    </span>
                </button>
                <button className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        예정 밥약
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {uncompletedMeetings ?? '-'}
                    </span>
                </button>
            </div>
            {/* 지난 밥 인증 내역 */}
            <span className="text-body2-semibold text-gray-8">
                지난 밥 인증 내역
            </span>
            {articlesState === 'loading' ? (
                <LoadingText
                    text="밥 인증 내역을 불러오는 중…"
                    className="py-20"
                />
            ) : articlesState === 'error' ? (
                <LoadError
                    text="밥 인증 내역을 불러오지 못했어요."
                    onRetry={() => onRetryArticles?.()}
                    className="py-20"
                />
            ) : articles.length === 0 ? (
                <EmptyState
                    size="inline"
                    className="py-20"
                    title="아직 밥 인증 내역이 없어요"
                />
            ) : (
                <div className="grid grid-cols-3 justify-items-center gap-12 pt-20">
                    {articles.map(article => (
                        <BobCheckHistoryItem
                            key={article.articleId}
                            imageUrl={article.imageUrl}
                        />
                    ))}
                </div>
            )}
        </section>
    )
}

function BobCheckHistoryItem({ imageUrl }: { imageUrl: string }) {
    return (
        <div className="rounded-12 bg-gray-3 relative h-110 w-110 overflow-hidden">
            <PhotoImg
                loading="lazy"
                decoding="async"
                className="rounded-12 h-full w-full object-cover"
                src={imageUrl}
                alt="밥 인증 사진"
            />
            {/* badge_date */}
        </div>
    )
}
