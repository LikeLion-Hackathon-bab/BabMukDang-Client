import { useState } from 'react'
import { ProfileDefaultIcon } from '@/assets/icons'
import { cn } from '@/lib/utils'

/**
 * 프로필 사진 한 곳. 사진이 없거나 불러오지 못하면 앱 공통 기본 아바타(주황 사람)를 보인다.
 * 화면마다 기본 사진이 달랐다(회색 원과 주황 사람). 크기·그림자는 className으로 준다.
 */
export function ProfileAvatar({
    src,
    label,
    className
}: {
    src?: string | null
    /** 읽어 주는 이름. 예) "김민준 프로필 사진" */
    label: string
    className?: string
}) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null)
    const show = Boolean(src) && failedSrc !== src
    if (!show)
        return (
            <ProfileDefaultIcon
                role="img"
                aria-label={`${label} 없음`}
                className={cn('rounded-full', className)}
            />
        )
    return (
        <img
            src={src ?? undefined}
            alt={label}
            decoding="async"
            onError={() => setFailedSrc(src ?? null)}
            className={cn('bg-gray-2 rounded-full object-cover', className)}
        />
    )
}
