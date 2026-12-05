import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { DishIcon, EmptyViewIcon, EmptyViewNotiIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { cn } from '@/lib/utils'

import { buttonClass } from './buttonStyle'

// 빈 화면·오류 화면 한 모양(DS-20, 디자인 점검 DV1-4).
// 그림 → 제목 → 설명 → 다음 할 일 버튼 순서. 글자색·간격·버튼 모양을 화면마다 따로 정하지 않는다.
// 그림: list(빈 목록 문서), noti(알림 자명종), dish(오류·없는 화면. 앱 탭의 밥그릇을 주황 계열로 크게)
export type EmptyStateIcon = 'list' | 'noti' | 'dish'

export function EmptyState({
    icon = 'list',
    title,
    description,
    action,
    role = 'status',
    className
}: {
    icon?: EmptyStateIcon
    title: ReactNode
    description?: ReactNode
    // 링크로 가는 다음 할 일(to) 또는 버튼 동작(onClick)
    // replace: 지금 화면을 기록에서 바꾼다(없는 페이지에서 홈으로 갈 때 뒤로 가기로 다시 오지 않게)
    action?:
        | { label: string; to: string; replace?: boolean }
        | { label: string; onClick: () => void }
    role?: 'status' | 'alert'
    className?: string
}) {
    return (
        <div
            role={role}
            className={cn(
                'flex w-full flex-col items-center gap-10 text-center',
                className
            )}>
            {icon === 'noti' ? (
                <EmptyViewNotiIcon aria-hidden="true" />
            ) : icon === 'dish' ? (
                <DishIcon
                    aria-hidden="true"
                    className="size-64"
                    strokecolor={COLORS.primary300}
                    bgcolor={COLORS.primary100}
                />
            ) : (
                <EmptyViewIcon aria-hidden="true" />
            )}
            <span className="text-body1-semibold text-gray-8 mt-6 break-keep whitespace-pre-line">
                {title}
            </span>
            {description && (
                <span className="text-caption-medium text-gray-5 break-keep whitespace-pre-line">
                    {description}
                </span>
            )}
            {action &&
                ('to' in action ? (
                    <Link
                        to={action.to}
                        replace={action.replace}
                        className={`mt-20 w-280 ${buttonClass()}`}>
                        {action.label}
                    </Link>
                ) : (
                    <button
                        type="button"
                        onClick={action.onClick}
                        className={`mt-20 w-280 ${buttonClass()}`}>
                        {action.label}
                    </button>
                ))}
        </div>
    )
}
