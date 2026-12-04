import { useEffect, useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'

import { loadMenuCategories } from '@/lib/menuCategories'
import { PULL_TRIGGER, type MenuPick } from '@/lib/pullRefresh'
import type { PullPhase } from '@/hooks/usePullToRefresh'

const REDUCED = '(prefers-reduced-motion: reduce)'

function cdnUrl(src: string) {
    if (src.startsWith('http')) return src
    const cdn = String(import.meta.env.VITE_CDN_URL ?? '').replace(/\/$/, '')
    return `${cdn}${src}`
}

// 메뉴 사진 주소. categories.json 은 앱 전체가 한 번만 받는다(loadMenuCategories).
function useMenuPhoto(id: string | undefined) {
    const [photo, setPhoto] = useState<string | null>(null)
    useEffect(() => {
        setPhoto(null)
        if (!id) return
        let alive = true
        loadMenuCategories()
            .then(list => {
                const found = list.find(c => String(c.id) === id)
                if (alive && found) setPhoto(cdnUrl(found.images.src))
            })
            // 사진을 못 받으면 수저 그림으로 대신한다
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [id])
    return photo
}

/**
 * 당기는 동안 목록 위에 드러나는 안내. 메뉴 사진이 당긴 만큼 돌고, "오늘 점심은 ○○ 어때요?"를 보여 준다.
 * 화면낭독기는 이 그림을 읽지 않는다(결과는 HomePage 의 알림 상자가 읽는다).
 */
export function PullRefreshIndicator({
    pull,
    phase,
    menu,
    meal
}: {
    pull: number
    phase: PullPhase
    menu: MenuPick | null
    meal: string
}) {
    const photo = useMenuPhoto(menu?.id)
    const [reduced, setReduced] = useState(false)
    useEffect(() => {
        const mq = window.matchMedia?.(REDUCED)
        if (!mq) return
        const sync = () => setReduced(mq.matches)
        sync()
        // 쓰는 중에 기기 설정을 바꿔도 따른다
        mq.addEventListener?.('change', sync)
        return () => mq.removeEventListener?.('change', sync)
    }, [])
    const refreshing = phase === 'refreshing'
    const armed = refreshing || pull >= PULL_TRIGGER
    const progress = Math.min(1, pull / PULL_TRIGGER)
    // 당긴 만큼 사진이 돈다. 새로고침 중에는 천천히 계속 돈다. 동작 줄이기면 돌지 않는다
    const rotate = reduced ? 0 : pull * 3

    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-full flex h-64 items-center justify-center gap-10"
            style={{ opacity: progress }}>
            <span
                className={`bg-primary-100 flex size-40 shrink-0 items-center justify-center overflow-hidden rounded-full ${
                    refreshing && !reduced ? 'ptr-spin' : ''
                }`}
                style={refreshing ? undefined : { rotate: `${rotate}deg` }}>
                {photo ? (
                    <img
                        src={photo}
                        alt=""
                        decoding="async"
                        className="size-full object-cover"
                    />
                ) : (
                    <UtensilsCrossed
                        className="text-primary-500 size-20"
                        strokeWidth={2}
                    />
                )}
            </span>
            <span className="flex min-w-0 flex-col">
                <span className="text-caption-medium text-gray-5">
                    {refreshing
                        ? '새 글을 불러오는 중'
                        : armed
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
