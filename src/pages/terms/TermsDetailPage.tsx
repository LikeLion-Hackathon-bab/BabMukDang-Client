import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useHeader } from '@/hooks'
import { useTerms } from '@/query/termsQuery'

// 약관 하나의 본문. 로그인 전에도 열린다(로그인 화면의 약관 링크).
export function TermsDetailPage() {
    const { type } = useParams()
    const { setTitle } = useHeader()
    const { data: terms, isLoading, isError, refetch } = useTerms()
    const doc = terms?.find(t => t.type === type)
    useEffect(() => {
        setTitle(doc?.title ?? '약관')
    }, [doc?.title])

    if (isLoading) return null
    if (isError)
        return (
            <button
                type="button"
                onClick={() => refetch()}
                className="text-body2-medium text-primary-700 mt-24 min-h-44 underline">
                약관을 불러오지 못했어요. 다시 불러오기
            </button>
        )
    if (!doc)
        return (
            <div className="flex flex-col items-center gap-16 pt-100">
                <p className="text-body1-medium text-black">
                    약관을 찾을 수 없어요.
                </p>
                <Link
                    to="/terms"
                    className="text-body1-medium text-primary-700 underline">
                    약관 목록으로
                </Link>
            </div>
        )
    return (
        <article className="flex flex-col gap-12 pt-16 pb-24">
            <h2 className="text-title2-semibold text-black">{doc.title}</h2>
            <p className="text-caption-medium text-gray-5">
                시행일 {doc.version}
            </p>
            <p className="text-body2-medium text-gray-7 break-keep whitespace-pre-line">
                {doc.content}
            </p>
        </article>
    )
}
