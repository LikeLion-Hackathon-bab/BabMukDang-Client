import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useHeader } from '@/hooks'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import {
    MENU_PHOTO_CREDITS_URL,
    MenuPhotoCredit,
    filterMenuPhotoCredits,
    parseMenuPhotoCredits
} from '@/lib/menuPhotoCredits'

// 메뉴 사진 대부분이 CC BY·CC BY-SA 라 작가·원본·라이선스를 밝혀야 한다.
// 출처 파일(마크다운 표)을 받아 앱 안에서 읽기 좋은 목록으로 보여 준다.
async function fetchCredits(): Promise<MenuPhotoCredit[]> {
    const res = await fetch(MENU_PHOTO_CREDITS_URL)
    if (!res.ok) throw new Error(`credits ${res.status}`)
    const rows = parseMenuPhotoCredits(await res.text())
    if (rows.length === 0) throw new Error('credits empty')
    return rows
}

// 모든 줄의 변경 내용이 같을 때만 위 안내에 한 번 쓰고, 아니면 줄마다 적는다
function sharedValue(values: string[]) {
    if (values.length === 0) return ''
    return values.every(v => v === values[0]) ? values[0] : ''
}

function ExternalLink({ text, url }: { text: string; url?: string }) {
    if (!url) return <span>{text}</span>
    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-7 break-all underline underline-offset-2">
            {text}
            <span className="sr-only"> (새 창)</span>
        </a>
    )
}

function CreditItem({
    credit,
    commonChanges
}: {
    credit: MenuPhotoCredit
    commonChanges: string
}) {
    return (
        <li className="rounded-12 flex flex-col gap-6 bg-white px-16 py-14">
            <h2 className="text-body1-semibold text-black">{credit.menu}</h2>
            <dl className="text-caption-medium text-gray-6 grid grid-cols-[auto_1fr] gap-x-10 gap-y-4">
                <dt className="text-gray-5">사진</dt>
                <dd className="min-w-0">
                    <ExternalLink {...credit.photo} />
                </dd>
                <dt className="text-gray-5">작가</dt>
                <dd className="min-w-0 break-words">{credit.author}</dd>
                <dt className="text-gray-5">라이선스</dt>
                <dd className="min-w-0">
                    <ExternalLink {...credit.license} />
                </dd>
                <dt className="text-gray-5">결과물</dt>
                <dd className="min-w-0">{credit.resultLicense}</dd>
                {credit.changes && credit.changes !== commonChanges && (
                    <>
                        <dt className="text-gray-5">변경</dt>
                        <dd className="min-w-0">{credit.changes}</dd>
                    </>
                )}
                {credit.note && (
                    <>
                        <dt className="text-gray-5">대체</dt>
                        <dd className="min-w-0 break-words">{credit.note}</dd>
                    </>
                )}
            </dl>
        </li>
    )
}

export function MenuPhotoCreditsPage() {
    const { setTitle, resetHeader } = useHeader()
    const [keyword, setKeyword] = useState('')
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['menuPhotoCredits'],
        queryFn: fetchCredits,
        staleTime: Infinity
    })

    useEffect(() => {
        setTitle('메뉴 사진 출처')
        return () => {
            resetHeader()
        }
    }, [])

    const rows = useMemo(() => data ?? [], [data])
    const commonChanges = useMemo(
        () => sharedValue(rows.map(row => row.changes)),
        [rows]
    )
    const shown = useMemo(
        () => filterMenuPhotoCredits(rows, keyword),
        [rows, keyword]
    )

    return (
        <div className="flex flex-col gap-16 pt-12 pb-24">
            <section className="rounded-12 text-caption-medium text-gray-7 flex flex-col gap-8 bg-white px-16 py-14 leading-relaxed break-keep">
                <p>
                    메뉴 사진은 위키미디어 공용(Wikimedia Commons)에서
                    가져왔어요. 사진마다 라이선스가 달라요(CC0, 퍼블릭 도메인,
                    CC BY, CC BY-SA). 아래에 메뉴마다 원본 사진, 작가,
                    라이선스를 모두 적었어요.
                </p>
                {commonChanges && (
                    <div>
                        <p>
                            모든 사진을 정사각형으로 자르고 크기·색을 조금
                            바꿨어요.
                        </p>
                        {/* 기술 세부는 접어 둔다(DS-22, DW4-15) */}
                        <details className="mt-4">
                            <summary className="relative -my-14 cursor-pointer py-14 underline underline-offset-2">
                                바꾼 내용 자세히
                            </summary>
                            <p className="mt-4">
                                480px·240px로 줄였고, 채도를 5% 올렸고,
                                WebP·AVIF로 바꿨어요({commonChanges}).
                            </p>
                        </details>
                    </div>
                )}
                <p>
                    '결과물'은 바꾼 사진의 라이선스예요. CC BY-SA 사진을 바꾼
                    결과물은 원본과 같은 CC BY-SA 버전으로 배포해요.
                </p>
                <p>
                    비슷한 메뉴의 사진을 빌려 쓴 경우 '대체'에 사진을 빌려 온
                    메뉴를 적었어요. 여러 메뉴가 같은 사진을 함께 쓰면 '같은
                    사진:' 뒤에 함께 쓰는 메뉴를 적었어요. 맞는 사진이 없는 메뉴
                    몇 개는 직접 그린 그림(CC0)이에요.
                </p>
                <p>
                    <a
                        href={MENU_PHOTO_CREDITS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2">
                        출처 표 원문 보기
                        <span className="sr-only"> (새 창)</span>
                    </a>
                </p>
            </section>

            <label className="shadow-drop-1 flex items-center rounded-full bg-white px-16 py-10">
                <span className="sr-only">메뉴 이름으로 찾기</span>
                <input
                    type="search"
                    autoComplete="off"
                    enterKeyHint="search"
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                    placeholder="메뉴 이름으로 찾기"
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 -my-10 min-w-0 flex-1 bg-transparent py-10 focus:outline-none"
                />
            </label>

            {isLoading ? (
                <LoadingText text="출처를 불러오는 중…" />
            ) : isError ? (
                <LoadError
                    text="출처를 불러오지 못했어요."
                    onRetry={() => refetch()}
                />
            ) : (
                <>
                    <p
                        className="text-caption-medium text-gray-5"
                        aria-live="polite">
                        {keyword.trim()
                            ? `찾은 메뉴 ${shown.length}개`
                            : `메뉴 ${rows.length}개`}
                    </p>
                    {shown.length === 0 ? (
                        <p className="text-body2-medium text-gray-5 py-24 text-center">
                            찾는 메뉴가 없어요.
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-8">
                            {shown.map(credit => (
                                <CreditItem
                                    key={credit.code + credit.menu}
                                    credit={credit}
                                    commonChanges={commonChanges}
                                />
                            ))}
                        </ul>
                    )}
                </>
            )}
        </div>
    )
}
