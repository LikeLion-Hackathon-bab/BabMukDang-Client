import { ArticleSummaryResponse } from '@/apis/dto'

export function FriendProfileSection({
    friends,
    completedMeetings,
    uncompletedMeetings,
    articles
}: {
    friends: number | null
    completedMeetings: number | null
    uncompletedMeetings: number | null
    articles: ArticleSummaryResponse[]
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
                        완료 밥약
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
            <div className="grid grid-cols-3 justify-items-center gap-12 pt-20">
                {articles.map(article => (
                    <BobCheckHistoryItem
                        key={article.articleId}
                        imageUrl={article.imageUrl}
                    />
                ))}
            </div>
        </section>
    )
}

function BobCheckHistoryItem({ imageUrl }: { imageUrl: string }) {
    return (
        <div className="rounded-12 bg-gray-3 relative h-110 w-110 overflow-hidden">
            <img
                loading="lazy"
                decoding="async"
                className="rounded-12 h-full w-full object-cover"
                src={imageUrl}
                alt="밥 인증 사진"></img>
            {/* badge_date */}
        </div>
    )
}
