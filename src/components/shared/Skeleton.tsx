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

// 알림·동네 소식 한 줄(아이콘 + 제목, 아래 본문 줄). NotificationCard 와 같은 안쪽 여백
export function NotificationRowSkeleton({ rows = 4 }: { rows?: number }) {
    return (
        <div className="flex w-full flex-col">
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    className="flex flex-col gap-10 px-20 py-16">
                    <div className="flex items-center gap-8">
                        <SkeletonBlock className="size-24 rounded-full" />
                        <SkeletonBlock className="h-18 w-1/2" />
                        <SkeletonBlock className="ml-auto h-12 w-40" />
                    </div>
                    <SkeletonBlock className="h-14 w-4/5" />
                </div>
            ))}
        </div>
    )
}

// 밥약 목록 카드(왼쪽 날짜 칸 + 점선 + 식당·장소). MeetingCard 와 같은 높이
export function MeetingCardSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <div className="flex w-full flex-col gap-16">
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    className="rounded-12 shadow-drop-1 flex w-full items-stretch bg-white">
                    <div className="flex w-88 shrink-0 flex-col items-center justify-center gap-12 py-16">
                        <SkeletonBlock className="h-20 w-48" />
                        <SkeletonBlock className="h-20 w-40" />
                    </div>
                    <div className="border-gray-2 my-8 border-l border-dashed" />
                    <div className="flex flex-1 flex-col justify-center gap-12 px-16 py-16">
                        <SkeletonBlock className="h-18 w-2/3" />
                        <SkeletonBlock className="h-14 w-1/2" />
                    </div>
                </div>
            ))}
        </div>
    )
}

// 내 밥그릇·친구 프로필 위쪽(사진 + 이름 + 소개 + 음식 칩 상자). ProfileSection 과 같은 틀
export function ProfileSectionSkeleton() {
    return (
        <div className="w-app -ml-20 flex flex-col items-center gap-12 bg-white px-20 py-20">
            <div className="flex flex-col items-center gap-7">
                <SkeletonBlock className="size-60 rounded-full" />
                <div className="flex flex-col items-center gap-6">
                    <SkeletonBlock className="h-22 w-96" />
                    <SkeletonBlock className="h-14 w-160" />
                </div>
            </div>
            <SkeletonBlock className="rounded-12 h-72 w-full max-w-300" />
        </div>
    )
}

// 쿠폰 카드(왼쪽 정보 + 오른쪽 사용 버튼). CouponCard 와 같은 높이
export function CouponCardSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <div className="flex w-full flex-col gap-16">
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={i}
                    className="flex w-full items-stretch">
                    <div className="rounded-12 shadow-drop-1 flex w-full items-center justify-between gap-12 bg-white py-12 pr-10 pl-16">
                        <div className="flex flex-1 flex-col gap-8">
                            <SkeletonBlock className="h-16 w-2/3" />
                            <SkeletonBlock className="h-12 w-1/2" />
                            <SkeletonBlock className="h-10 w-1/3" />
                        </div>
                        <SkeletonBlock className="rounded-5 size-62" />
                    </div>
                    <div className="rounded-12 shadow-drop-1 flex w-72 flex-none items-center justify-center bg-white">
                        <SkeletonBlock className="size-24" />
                    </div>
                </div>
            ))}
        </div>
    )
}

// 밥 인증 내역 3열 사진 칸
export function PhotoGridSkeleton({ cells = 9 }: { cells?: number }) {
    return (
        <div className="grid grid-cols-3 justify-items-center gap-12 pt-20">
            {Array.from({ length: cells }, (_, i) => (
                <SkeletonBlock
                    key={i}
                    className="rounded-12 aspect-square w-full max-w-110"
                />
            ))}
        </div>
    )
}
