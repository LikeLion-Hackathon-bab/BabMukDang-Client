import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useHeader } from '@/hooks/useHeader'
import { buttonClass } from '@/components/shared/buttonStyle'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { useMerchantHistory } from '@/query/merchantQuery'
import type { NewsView } from '@owner/apis/owner'
import { NewsCard } from '@owner/components/NewsCard'
import {
    countsTowardLimit,
    formatPeriod,
    groupNews,
    MAX_LIVE_NEWS,
    NEWS_GROUP_LABEL,
    newsGroup,
    type NewsGroup
} from '@owner/lib/news'
import { ownerErrorMessage } from '@owner/lib/ownerErrors'
import { useMyNews, useOwnerMe } from '@owner/query'
import { parseServerTime } from '@/lib/serverTime'

const ORDER: NewsGroup[] = ['live', 'scheduled', 'hidden', 'ended']

export function HomePage() {
    const { setTitle } = useHeader()
    const me = useOwnerMe()
    useEffect(() => {
        setTitle(me.data?.merchant?.name ?? '밥먹댕 사장님')
    }, [setTitle, me.data?.merchant?.name])
    const history = useMerchantHistory(true)
    const news = useMyNews()
    const list = news.data?.content ?? []
    const full = countsTowardLimit(list) >= MAX_LIVE_NEWS

    return (
        <div className="flex flex-col gap-24 pt-8">
            <Link
                to="/coupon"
                className="rounded-12 bg-gray-1 flex items-center justify-between gap-12 p-16">
                <span className="flex flex-col gap-4">
                    <span className="text-caption-medium text-gray-6">
                        오늘 쿠폰 사용
                    </span>
                    <span className="text-title2-bold text-gray-8">
                        {history.isSuccess
                            ? `${history.data.data.count}건`
                            : history.isError
                              ? '-'
                              : '…'}
                    </span>
                </span>
                <span className={buttonClass({ size: 'sm' })}>코드 확인</span>
            </Link>

            {news.isSuccess && <OwnerTodo list={list} />}

            <section
                aria-labelledby="my-news"
                className="flex flex-col gap-12">
                <div className="flex items-center justify-between">
                    <h2
                        id="my-news"
                        className="text-body1-semibold text-gray-8">
                        내 가게 소식
                    </h2>
                    {full ? (
                        <span className="text-caption-medium text-gray-5">
                            게시 중 {MAX_LIVE_NEWS}개(최대)
                        </span>
                    ) : (
                        <Link
                            to="/news/new"
                            className={buttonClass({
                                color: 'primary',
                                size: 'sm'
                            })}>
                            소식 쓰기
                        </Link>
                    )}
                </div>
                {news.isPending && <LoadingText text="소식을 불러오는 중…" />}
                {news.isError && (
                    <LoadError
                        text={ownerErrorMessage(
                            news.error,
                            '소식을 불러오지 못했어요.'
                        )}
                        onRetry={() => void news.refetch()}
                    />
                )}
                {news.isSuccess && list.length === 0 && (
                    <EmptyState
                        size="inline"
                        title="아직 올린 소식이 없어요"
                        description="할인·오늘의 메뉴를 올리면 근처 밥먹댕 손님에게 보여요."
                        action={{ label: '첫 소식 쓰기', to: '/news/new' }}
                    />
                )}
                {news.isSuccess && list.length > 0 && (
                    <NewsGroups list={list} />
                )}
            </section>
        </div>
    )
}

function NewsGroups({ list }: { list: NewsView[] }) {
    const groups = groupNews(list)
    return (
        <div className="flex flex-col gap-20">
            {ORDER.filter(g => groups[g].length > 0).map(g => (
                <div
                    key={g}
                    className="flex flex-col">
                    <h3 className="text-caption-medium text-gray-6 pb-4">
                        {NEWS_GROUP_LABEL[g]} {groups[g].length}
                    </h3>
                    <ul className="divide-gray-1 flex flex-col divide-y">
                        {groups[g].map(n => (
                            <li key={n.id}>
                                <Link
                                    to={`/news/${n.id}`}
                                    className="flex flex-col py-14">
                                    <NewsCard
                                        kind={n.kind}
                                        title={n.title}
                                        body={n.body}
                                        imageUrl={n.imageUrl}
                                        period={formatPeriod(
                                            n.startAt,
                                            n.endAt
                                        )}
                                        status={NEWS_GROUP_LABEL[newsGroup(n)]}
                                        createdAt={n.createdAt}
                                    />
                                    {n.status === 'HIDDEN' &&
                                        n.hiddenReason && (
                                            <span className="text-caption-medium text-primary-700 pt-6">
                                                내린 이유: {n.hiddenReason}
                                            </span>
                                        )}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    )
}

/**
 * 홈 맨 위 "확인할 일". 사장님 도구들처럼 지금 손볼 것 하나를 먼저 보여 준다.
 * 내린 소식은 고칠 수 없어서(서버 NEWS_HIDDEN) 지우고 새로 올리게 안내한다. 기간이 끝난 내린 소식은 세지 않는다.
 */
function OwnerTodo({ list }: { list: NewsView[] }) {
    if (list.length === 0) return null
    const now = new Date()
    const groups = groupNews(list, now)
    const hidden = groups.hidden.filter(n => parseServerTime(n.endAt) > now)
    if (hidden.length > 0) {
        return (
            <Link
                to={`/news/${hidden[0].id}`}
                className="rounded-12 border-primary-200 bg-primary-100 flex flex-col gap-4 border p-16">
                <span className="text-body1-semibold text-gray-8">
                    운영자가 내린 소식이 {hidden.length}개 있어요
                </span>
                <span className="text-body2-medium text-gray-6">
                    내린 이유를 보고, 지운 뒤 고친 내용으로 새로 올려 주세요.
                </span>
            </Link>
        )
    }
    if (groups.live.length === 0) {
        return (
            <Link
                to="/news/new"
                className="rounded-12 bg-gray-1 flex flex-col gap-4 p-16">
                <span className="text-body1-semibold text-gray-8">
                    지금 손님에게 보이는 소식이 없어요
                </span>
                <span className="text-body2-medium text-gray-6">
                    {groups.scheduled.length > 0
                        ? '게시 예정 소식은 시작 시각부터 보여요. 사진을 넣은 할인·오늘의 메뉴 소식이 눈에 잘 띄어요.'
                        : '사진을 넣은 할인·오늘의 메뉴 소식이 눈에 잘 띄어요.'}
                </span>
            </Link>
        )
    }
    return null
}
