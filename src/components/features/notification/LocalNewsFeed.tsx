import { useQuery } from '@tanstack/react-query'
import { LoadError } from '@/components/shared/LoadState'
import { Link } from 'react-router-dom'

import { NotiEmptyState } from '@/components/features/home/noti/NotiEmptyState'
import {
    getNotifications,
    localNewsKey,
    type LocalNewsType
} from '@/apis/notification'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import { kakaoPlaceLink } from '@/lib/ownerAdminCopy'

import { RelativeTime } from '@/components/shared/RelativeTime'
import { isInternalPath, safeExternalUrl } from './notificationKinds'
import { localNewsStatus } from './localNewsPeriod'
import {
    LoadingSkeleton,
    NotificationRowSkeleton
} from '@/components/shared/Skeleton'

// 시안 필터 3개 ↔ 기획 문서 §14.3 다섯 분류 매핑(DECISIONS.md 참고).
// all 은 분류를 넘기지 않는다(서버가 모든 동네소식을 준다)
export const LOCAL_NEWS_TYPES_BY_FILTER: Record<string, LocalNewsType[]> = {
    all: [],
    school: ['SCHOOL_NEWS'],
    restaurant: ['COMMERCIAL_NEWS', 'DISCOUNT_NEWS', 'MEAL_NEWS'],
    area: ['AREA_NEWS']
}

// 사장님 가게 소식 분류 칩
const OWNER_KIND_CHIP: Record<string, string> = {
    COMMERCIAL_NEWS: '상권',
    DISCOUNT_NEWS: '할인',
    MEAL_NEWS: '식사'
}

const TYPE_LABEL: Record<string, string> = {
    SCHOOL_NEWS: '학교 소식',
    AREA_NEWS: '지역 소식',
    COMMERCIAL_NEWS: '상권 소식',
    DISCOUNT_NEWS: '할인 소식',
    MEAL_NEWS: '식사 관련 소식'
}

// SCR-26 동네 소식: 선택한 필터의 소식 카드.
export function LocalNewsFeed({ filterKey }: { filterKey: string }) {
    const types = LOCAL_NEWS_TYPES_BY_FILTER[filterKey] ?? []
    const { openReport, reportUi } = useReportFlow()
    const news = useQuery({
        queryKey: ['notifications', 'LOCAL_NEWS', filterKey, types],
        queryFn: () => getNotifications('LOCAL_NEWS', types)
    })
    if (news.isLoading)
        return (
            <LoadingSkeleton text="소식을 불러오는 중…">
                <NotificationRowSkeleton />
            </LoadingSkeleton>
        )
    if (news.isError)
        return (
            <LoadError
                text="소식을 불러오지 못했어요."
                onRetry={() => news.refetch()}
            />
        )
    const items = news.data ?? []
    if (items.length === 0)
        return (
            <div className="py-40">
                <NotiEmptyState
                    variant="local"
                    className="h-full pt-0 pb-90"
                />
            </div>
        )
    return (
        <>
            <ul
                className="flex flex-col"
                aria-label="동네 소식 목록">
                {items.map(item => {
                    const status = localNewsStatus(item.period)
                    const isOwner = item.source === 'OWNER'
                    const kakao = isOwner
                        ? kakaoPlaceLink(item.kakaoPlaceUrl)
                        : null
                    const kind = OWNER_KIND_CHIP[item.type]
                    // 시안 1232:25679 카드: 위 줄(출처·시각), 굵은 제목, 아래 줄 "기간 · 진행중", 오른쪽에 사진.
                    const body = (
                        <>
                            <span className="flex w-full flex-row items-center justify-between gap-8">
                                {isOwner ? (
                                    <span className="flex min-w-0 flex-row items-center gap-6">
                                        {kind && (
                                            <span className="text-caption-medium bg-gray-2 text-gray-7 shrink-0 rounded-full px-8 py-2">
                                                {kind}
                                            </span>
                                        )}
                                        <span className="text-caption-medium text-gray-7 min-w-0 break-keep">
                                            {item.merchantName ??
                                                '우리 동네 가게'}
                                        </span>
                                    </span>
                                ) : (
                                    <span className="text-caption-medium text-gray-7 min-w-0 break-keep">
                                        {TYPE_LABEL[item.type] ?? '동네 소식'}
                                    </span>
                                )}
                                <span className="text-caption-medium text-gray-5 shrink-0">
                                    <RelativeTime value={item.createdAt} />
                                </span>
                            </span>
                            <span className="flex flex-row items-center justify-between gap-12">
                                <span className="flex min-w-0 flex-col gap-6">
                                    <span className="text-body1-semibold text-gray-8 break-keep">
                                        {item.title}
                                    </span>
                                    {item.body && (
                                        <span className="text-caption-medium text-gray-5 break-keep">
                                            {item.body}
                                        </span>
                                    )}
                                    {(item.period || status) && (
                                        <span className="text-caption-medium text-gray-5">
                                            {[item.period, status]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    )}
                                </span>
                                {item.imageUrl && (
                                    <img
                                        loading="lazy"
                                        decoding="async"
                                        src={item.imageUrl}
                                        alt=""
                                        className="rounded-5 bg-gray-2 h-58 w-58 shrink-0 object-cover"
                                    />
                                )}
                            </span>
                        </>
                    )
                    return (
                        <li
                            key={localNewsKey(item)}
                            className="flex flex-col gap-8 px-20 py-16">
                            {isOwner ? (
                                <>
                                    <div className="flex flex-col gap-8">
                                        {body}
                                    </div>
                                    <span className="flex flex-row items-center gap-12">
                                        {kakao && (
                                            // 카카오맵 가게 페이지는 새 탭으로, 이 앱을 건드리지 못하게
                                            <a
                                                href={kakao}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-body2-semibold text-gray-7 flex min-h-44 items-center underline">
                                                카카오맵에서 보기
                                                <span className="sr-only">
                                                    (새 창)
                                                </span>
                                            </a>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openReport({
                                                    type: 'OWNER_NEWS',
                                                    id: item.id
                                                })
                                            }
                                            className="text-body2-medium text-gray-5 ml-auto flex min-h-44 items-center">
                                            신고
                                        </button>
                                    </span>
                                </>
                            ) : isInternalPath(item.url) ? (
                                <Link
                                    to={item.url}
                                    className="flex flex-col gap-8">
                                    {body}
                                </Link>
                            ) : safeExternalUrl(item.url) ? (
                                // 외부 소식 페이지는 새 탭으로, 열린 페이지가 이 앱(window.opener)을 건드리지 못하게
                                <a
                                    href={safeExternalUrl(item.url)!}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex flex-col gap-8">
                                    {body}
                                    <span className="sr-only">(새 창)</span>
                                </a>
                            ) : (
                                body
                            )}
                        </li>
                    )
                })}
            </ul>
            {reportUi}
        </>
    )
}
