import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { DishIcon, EmptyViewIcon, EmptyViewNotiIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { cn } from '@/lib/utils'

import { buttonClass } from './buttonStyle'

// 빈 화면·오류 화면 한 모양(DS-20, 디자인 점검 DV1-4, C-UI1).
// 그림 → 제목 → 설명 → 다음 할 일 버튼 순서. 글자색·간격·버튼 모양을 화면마다 따로 정하지 않는다.
// size
// - page: 화면 하나가 통째로 비었을 때. 그림·제목·설명·버튼(진회색 큰 버튼)
// - inline: 화면 안 한 칸(카드·섹션·탭 목록 한 부분)이 비었을 때. 그림 없이 글자만,
//   버튼은 연회색 작은 버튼. 한 화면에 빈 칸이 여럿이어도 그림·큰 버튼이 되풀이되지 않는다.
// 그림: list(빈 목록 문서), noti(알림 자명종), dish(오류·없는 화면. 앱 탭의 밥그릇을 주황 계열로 크게)
export type EmptyStateIcon = 'list' | 'noti' | 'dish'
export type EmptyStateSize = 'page' | 'inline'

// 링크로 가는 다음 할 일(to) 또는 버튼 동작(onClick)
// replace: 지금 화면을 기록에서 바꾼다(없는 페이지에서 홈으로 갈 때 뒤로 가기로 다시 오지 않게)
export type EmptyStateAction =
    | { label: string; to: string; replace?: boolean }
    | { label: string; onClick: () => void }

const STYLE: Record<
    EmptyStateSize,
    { box: string; title: string; description: string; action: string }
> = {
    page: {
        box: 'gap-10',
        title: 'text-body1-semibold text-gray-8 mt-6',
        description: 'text-caption-medium text-gray-5',
        action: `mt-20 w-280 max-w-full ${buttonClass()}`
    },
    inline: {
        box: 'gap-4',
        title: 'text-body2-medium text-gray-5',
        description: 'text-caption-medium text-gray-5',
        action: `mt-8 ${buttonClass({ color: 'weak', size: 'sm' })}`
    }
}

function Illustration({ icon }: { icon: EmptyStateIcon }) {
    if (icon === 'noti') return <EmptyViewNotiIcon aria-hidden="true" />
    if (icon === 'dish')
        return (
            <DishIcon
                aria-hidden="true"
                className="size-64"
                strokecolor={COLORS.primary300}
                bgcolor={COLORS.primary100}
            />
        )
    return <EmptyViewIcon aria-hidden="true" />
}

export function EmptyState({
    icon = 'list',
    size = 'page',
    title,
    description,
    action,
    role = 'status',
    className
}: {
    icon?: EmptyStateIcon
    size?: EmptyStateSize
    title: ReactNode
    description?: ReactNode
    action?: EmptyStateAction
    // null: 화면에 이미 상태 알림 칸이 있어 이 글은 알림으로 읽히지 않게 할 때
    role?: 'status' | 'alert' | null
    className?: string
}) {
    const s = STYLE[size]
    return (
        <div
            className={cn(
                'flex w-full flex-col items-center text-center',
                s.box,
                className
            )}>
            {size === 'page' && <Illustration icon={icon} />}
            {/* 알림 범위(role)는 글자에만 둔다. 버튼 이름까지 함께 읽히지 않게 */}
            <div
                role={role ?? undefined}
                className={`flex w-full flex-col ${s.box}`}>
                {/* 글자 묶음 클래스와 색 클래스를 함께 쓰므로 tailwind-merge(cn) 대신 문자열로 잇는다 */}
                <span className={`${s.title} break-keep whitespace-pre-line`}>
                    {title}
                </span>
                {description && (
                    <span
                        className={`${s.description} break-keep whitespace-pre-line`}>
                        {description}
                    </span>
                )}
            </div>
            {action &&
                ('to' in action ? (
                    <Link
                        to={action.to}
                        replace={action.replace}
                        className={s.action}>
                        {action.label}
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={action.onClick}
                        className={s.action}>
                        {action.label}
                    </button>
                ))}
        </div>
    )
}
