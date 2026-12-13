import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useHeader } from '@/hooks/useHeader'
import { buttonClass } from '@/components/shared/buttonStyle'
import { useOwnerMe } from '@owner/query'
import { ownerLogout } from '@owner/lib/logout'

export function ShopPage() {
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle('가게')
    }, [setTitle])
    const me = useOwnerMe()
    const m = me.data?.merchant
    const app = me.data?.application
    const rows: [string, string][] = m
        ? [
              ['가게 이름', m.name],
              ['주소', m.address],
              ['전화', m.phone],
              ['카카오맵', m.kakaoPlaceUrl ?? '없음'],
              ['사업자번호', app ? `끝 4자리 ${app.businessNumberLast4}` : '-']
          ]
        : []
    return (
        <div className="flex flex-col gap-24 pt-12">
            <section className="flex flex-col gap-12">
                <dl className="rounded-12 bg-gray-1 flex flex-col gap-10 p-16">
                    {rows.map(([k, v]) => (
                        <div
                            key={k}
                            className="flex gap-12">
                            <dt className="text-caption-medium text-gray-5 w-72 shrink-0 pt-2">
                                {k}
                            </dt>
                            <dd className="text-body2-medium text-gray-8 min-w-0 break-all">
                                {v}
                            </dd>
                        </div>
                    ))}
                </dl>
                <Link
                    to="/shop/edit"
                    className={buttonClass({ color: 'weak' })}>
                    가게 정보 고치기
                </Link>
            </section>
            <nav
                aria-label="더 보기"
                className="divide-gray-1 flex flex-col divide-y">
                <Link
                    to="/inquiry"
                    className="text-body1-medium text-gray-8 flex min-h-52 items-center">
                    문의하기
                </Link>
                <button
                    type="button"
                    onClick={() => void ownerLogout()}
                    className="text-body1-medium text-gray-8 flex min-h-52 items-center">
                    로그아웃
                </button>
            </nav>
        </div>
    )
}
