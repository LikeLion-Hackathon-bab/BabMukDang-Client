import { useEffect, useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'

import { loadMenuCategories } from '@/lib/menuCategories'
import { usePullIndicator } from './pullIndicatorStore'

function cdnUrl(src: string) {
    if (src.startsWith('http')) return src
    const cdn = String(import.meta.env.VITE_CDN_URL ?? '').replace(/\/$/, '')
    return `${cdn}${src}`
}

// 메뉴 사진 주소. categories.json 은 앱 전체가 한 번만 받는다(loadMenuCategories).
function useMenuPhoto(id: string | undefined) {
    const [photo, setPhoto] = useState<string | null>(null)
    const [avif, setAvif] = useState<string | null>(null)
    useEffect(() => {
        setPhoto(null)
        setAvif(null)
        if (!id) return
        let alive = true
        loadMenuCategories()
            .then(list => {
                const found = list.find(c => String(c.id) === id)
                // 40px 동그라미라 480 WebP 대신 240 AVIF(srcset 첫 항목)를 쓴다. AVIF 못 읽는 브라우저는 <picture> 의 WebP
                if (alive && found) setPhoto(cdnUrl(found.images.src))
                const first = found?.images.avifSrcset
                    ?.split(',')[0]
                    ?.trim()
                    .split(/\s+/)[0]
                if (alive && first) setAvif(cdnUrl(first))
            })
            // 사진을 못 받으면 수저 그림으로 대신한다
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [id])
    return { photo, avif }
}

/**
 * 당기는 동안 목록 위에 드러나는 안내. 메뉴 사진이 당긴 만큼 돌며 커지고, "오늘 점심은 ○○ 어때요?"를 보여 준다.
 * 위치·투명도·회전·크기는 usePullToRefresh 가 요소 style 에 직접 쓴다(전환 규칙은 main.css).
 * 이 컴포넌트는 단계·메뉴가 바뀔 때만 다시 그린다(pullIndicatorStore).
 * 화면낭독기는 이 그림을 읽지 않는다(결과는 HomePage 의 알림 상자가 읽는다).
 */
export function PullRefreshIndicator() {
    const { phase, menu, meal } = usePullIndicator()
    const { photo, avif } = useMenuPhoto(menu?.id)
    const refreshing = phase === 'refreshing'
    // 다 불러온 뒤 안내가 사라지는 동안(0.45초)은 계속 돌게 둔다. 바로 떼면 사진이 0도로 툭 튄다
    const [spinning, setSpinning] = useState(false)
    useEffect(() => {
        if (refreshing) {
            setSpinning(true)
            return
        }
        const t = setTimeout(() => setSpinning(false), 450)
        return () => clearTimeout(t)
    }, [refreshing])

    return (
        <div
            aria-hidden="true"
            className="ptr-indicator pointer-events-none absolute inset-x-0 bottom-full flex h-64 items-center justify-center gap-10">
            <span className="ptr-photo bg-primary-100 flex size-40 shrink-0 overflow-hidden rounded-full">
                <span
                    className={`flex size-full items-center justify-center ${
                        spinning ? 'ptr-spin' : ''
                    }`}>
                    {photo ? (
                        <picture className="size-full">
                            {avif && (
                                <source
                                    type="image/avif"
                                    srcSet={avif}
                                />
                            )}
                            <img
                                src={photo}
                                alt=""
                                decoding="async"
                                className="size-full object-cover"
                            />
                        </picture>
                    ) : (
                        <UtensilsCrossed
                            className="text-primary-500 size-20"
                            strokeWidth={2}
                        />
                    )}
                </span>
            </span>
            <span className="flex min-w-0 flex-col">
                <span className="text-caption-medium text-gray-5">
                    {refreshing
                        ? '새 글을 불러오는 중'
                        : phase === 'armed'
                          ? '놓으면 새로고침'
                          : '당겨서 새로고침'}
                </span>
                {menu && (
                    <span className="text-body2-semibold text-gray-8 truncate">
                        오늘 {meal}은{' '}
                        <span className="text-primary-700">{menu.name}</span>{' '}
                        어때요?
                    </span>
                )}
            </span>
        </div>
    )
}
