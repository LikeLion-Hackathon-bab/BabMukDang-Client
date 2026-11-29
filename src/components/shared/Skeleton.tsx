import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

// 내용 자리를 회색 덩어리로 먼저 보여 주는 로딩 화면(스켈레톤).
// - 빨리 끝나는 요청에서 번쩍이지 않게 0.15초 뒤에 나타난다.
// - 화면 읽기 프로그램에는 덩어리 대신 text("X를 불러오는 중…")만 읽힌다.
// - 반짝임(pulse)은 동작 줄이기를 켠 기기에서 멈춘다(motion-safe).
export function SkeletonBlock({ className }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn(
                'bg-gray-2 rounded-8 motion-safe:animate-pulse',
                className
            )}
        />
    )
}

export function LoadingSkeleton({
    text,
    className,
    children
}: {
    text: string
    className?: string
    children: ReactNode
}) {
    return (
        <div
            role="status"
            className={cn('skeleton-delay w-full', className)}>
            <span className="sr-only">{text}</span>
            {children}
        </div>
    )
}

// 홈 피드 글 한 장(머리줄 + 화면 폭 사진 + 식당 줄). PostCard 와 같은 간격
export function PostCardSkeleton() {
    return (
        <div className="flex w-full flex-col gap-12">
            <div className="flex items-center gap-10">
                <SkeletonBlock className="size-24 rounded-full" />
                <SkeletonBlock className="h-16 w-88" />
                <SkeletonBlock className="ml-auto h-12 w-40" />
            </div>
            <SkeletonBlock className="w-app -ml-20 aspect-square rounded-none" />
            <SkeletonBlock className="rounded-12 h-56 w-full" />
        </div>
    )
}

// 밥약 공고 카드(AnnouncementCard 크기)
export function AnnouncementCardSkeleton() {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto flex min-h-353 w-280 max-w-[calc(var(--app-width)-40px)] flex-col gap-16 bg-white px-12 py-12">
            <div className="flex items-center gap-8">
                <SkeletonBlock className="size-20 rounded-full" />
                <SkeletonBlock className="h-16 w-72" />
            </div>
            <SkeletonBlock className="h-20 w-full" />
            <SkeletonBlock className="h-20 w-3/4" />
            <SkeletonBlock className="mt-auto h-44 w-full rounded-full" />
        </div>
    )
}

// 사람 목록 한 줄(사진 + 이름)
export function ListRowSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <div className="flex w-full flex-col gap-10">
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    className="rounded-12 flex items-center gap-12 bg-white px-16 py-12">
                    <SkeletonBlock className="size-40 rounded-full" />
                    <SkeletonBlock className="h-16 w-1/3" />
                </div>
            ))}
        </div>
    )
}
