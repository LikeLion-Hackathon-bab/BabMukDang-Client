import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { getInquiry, inquiryCategoryLabel } from '@/apis/inquiry'
import { apiErrorOf } from '@/lib/serverCopy'
import { formatServerMeetingTime } from '@/lib/serverTime'
import { StatusBadge } from './InquiryListPage'
import { useSubScreen } from './useSubScreen'
import { EmptyState } from '@/components/shared/EmptyState'

export function InquiryDetailPage() {
    useSubScreen('문의 내용')
    const { id } = useParams()
    const inquiryId = Number(id)
    const valid = Number.isInteger(inquiryId) && inquiryId > 0
    const query = useQuery({
        queryKey: ['inquiries', 'detail', inquiryId],
        queryFn: () => getInquiry(inquiryId),
        select: r => r.data,
        enabled: valid,
        // 없는 문의는 다시 물어도 없다
        retry: (count, e) => apiErrorOf(e).status !== 404 && count < 2
    })

    if (!valid || apiErrorOf(query.error).status === 404)
        return (
            <EmptyState
                icon="dish"
                role="alert"
                className="py-60"
                title="문의를 찾을 수 없어요."
                action={{ label: '문의 내역으로', to: '/settings/inquiries' }}
            />
        )
    if (query.isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                불러오는 중…
            </p>
        )
    if (query.isError || !query.data)
        return (
            <div role="alert">
                <button
                    type="button"
                    className="rounded-12 text-body2-semibold text-gray-7 mt-24 min-h-44 w-full bg-white px-16"
                    onClick={() => query.refetch()}>
                    문의를 불러오지 못했어요. 다시 불러오기
                </button>
            </div>
        )

    const q = query.data
    return (
        <article className="flex flex-col gap-16 pt-8 pb-40">
            <header className="flex flex-col gap-8">
                <div className="flex items-center justify-between gap-12">
                    <span className="text-caption-medium text-gray-6">
                        {inquiryCategoryLabel(q.category)}
                    </span>
                    <StatusBadge status={q.status} />
                </div>
                <h2 className="text-title2-semibold break-words text-black">
                    {q.title}
                </h2>
                <p className="text-caption-regular text-gray-5">
                    {formatServerMeetingTime(q.createdAt)} 보냄
                </p>
            </header>
            <p className="rounded-12 text-body2-medium text-gray-7 bg-white p-16 break-words whitespace-pre-wrap">
                {q.content}
            </p>
            <dl className="text-caption-regular text-gray-5 flex flex-col gap-4">
                <div className="flex gap-8">
                    <dt>답 받을 메일</dt>
                    <dd className="min-w-0 break-all">
                        {q.replyEmail || '앱에서만 확인'}
                    </dd>
                </div>
                {q.appVersion && (
                    <div className="flex gap-8">
                        <dt>앱 버전</dt>
                        <dd>{q.appVersion}</dd>
                    </div>
                )}
            </dl>
            <section
                aria-labelledby="inquiry-answer"
                className="rounded-12 border-gray-2 flex flex-col gap-8 border bg-white p-16">
                <h3
                    id="inquiry-answer"
                    className="text-body1-semibold text-black">
                    답변
                </h3>
                {q.status === 'ANSWERED' && q.answer ? (
                    <>
                        <p className="text-body2-medium text-gray-7 break-words whitespace-pre-wrap">
                            {q.answer}
                        </p>
                        {q.answeredAt && (
                            <p className="text-caption-regular text-gray-5">
                                {formatServerMeetingTime(q.answeredAt)} 답변
                            </p>
                        )}
                    </>
                ) : (
                    <p className="text-body2-medium text-gray-5 break-keep">
                        답변을 준비하고 있어요. 답변이 오면 여기에서 볼 수
                        있어요.
                    </p>
                )}
            </section>
        </article>
    )
}
