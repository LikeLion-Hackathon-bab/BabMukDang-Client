import type { NewsKind } from '@owner/apis/owner'
import { NEWS_KIND_LABEL } from '@owner/lib/news'
import { RelativeTime } from '@/components/shared/RelativeTime'

// 사용자 앱 동네소식 카드(LocalNewsFeed)와 같은 모양. 미리보기와 내 소식 목록이 같이 쓴다.
export function NewsCard({
    kind,
    title,
    body,
    imageUrl,
    period,
    status,
    createdAt
}: {
    kind: NewsKind | ''
    title: string
    body: string
    imageUrl: string | null
    period?: string
    status?: string
    createdAt?: string
}) {
    return (
        <span className="flex flex-col gap-8">
            <span className="flex w-full flex-row items-center justify-between gap-8">
                <span className="text-caption-medium text-gray-7 min-w-0 break-keep">
                    {kind ? NEWS_KIND_LABEL[kind] : '동네 소식'}
                </span>
                <span className="text-caption-medium text-gray-5 shrink-0">
                    {createdAt ? <RelativeTime value={createdAt} /> : '방금'}
                </span>
            </span>
            <span className="flex flex-row items-center justify-between gap-12">
                <span className="flex min-w-0 flex-col gap-6">
                    <span className="text-body1-semibold text-gray-8 break-keep">
                        {title || '제목'}
                    </span>
                    {body && (
                        <span className="text-caption-medium text-gray-5 line-clamp-3 break-keep whitespace-pre-line">
                            {body}
                        </span>
                    )}
                    {(period || status) && (
                        <span className="text-caption-medium text-gray-5">
                            {[period, status].filter(Boolean).join(' · ')}
                        </span>
                    )}
                </span>
                {imageUrl && (
                    <img
                        loading="lazy"
                        decoding="async"
                        src={imageUrl}
                        alt=""
                        className="rounded-5 bg-gray-2 h-58 w-58 shrink-0 object-cover"
                    />
                )}
            </span>
        </span>
    )
}
