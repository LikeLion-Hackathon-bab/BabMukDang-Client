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

// 줄마다 같은 변경 내용은 위 안내에 한 번만 쓰고, 다른 줄만 따로 적는다
function mostCommon(values: string[]) {
    const counts = new Map<string, number>()
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
    let best = ''
    let bestCount = 0
    for (const [v, n] of counts)
        if (n > bestCount) {
            best = v
            bestCount = n
        }
    return best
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
    const shareAlike = credit.license.text.includes('BY-SA')
    return (
        <li className="rounded-12 flex flex-col gap-6 bg-white px-16 py-14">
            <p className="text-body1-semibold text-black">{credit.menu}</p>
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
                    {shareAlike && ' (바꾼 사진도 같은 라이선스)'}
                </dd>
                {credit.changes && credit.changes !== commonChanges && (
                    <>
                        <dt className="text-gray-5">변경</dt>
                        <dd className="min-w-0">{credit.changes}</dd>
                    </>
                )}
                {credit.note && (
                    <>
                        <dt className="text-gray-5">참고</dt>
                        <dd className="min-w-0 break-words">{credit.note}</dd>
                    </>
                )}
            </dl>
        </li>
    )
}

export function MenuPhotoCreditsPage() {
    const { setTitle } = useHeader()
    const [keyword, setKeyword] = useState('')
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['menuPhotoCredits'],
        queryFn: fetchCredits,
        staleTime: Infinity
    })

    useEffect(() => {
        setTitle('메뉴 사진 출처')
    }, [])

    const rows = useMemo(() => data ?? [], [data])
    const commonChanges = useMemo(
        () => mostCommon(rows.map(row => row.changes)),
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
                    메뉴 사진은 위키미디어 공용(Wikimedia Commons)에 올라온
                    사진을 각 라이선스 조건에 맞춰 썼어요. 사진마다 작가와
                    라이선스가 달라 아래에 모두 적었어요.
                </p>
                {commonChanges && (
                    <p>
                        모든 사진에 같은 변경을 했어요({commonChanges}). 원본
                        사진은 링크에서 볼 수 있어요.
                    </p>
                )}
                <p>
                    CC BY-SA 사진을 바꾼 사진은 원본과 같은 CC BY-SA 라이선스로
                    배포해요. 사진을 구하지 못한 몇 개 메뉴는 직접 그린
                    그림(CC0)을 써요.
                </p>
            </section>

            <label className="shadow-drop-1 flex items-center rounded-full bg-white px-16 py-10">
                <span className="sr-only">메뉴 이름으로 찾기</span>
                <input
                    type="search"
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                    placeholder="메뉴 이름으로 찾기"
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 min-w-0 flex-1 bg-transparent focus:outline-none"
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
