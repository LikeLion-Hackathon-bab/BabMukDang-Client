import { useState } from 'react'
// 그림 파일을 <img> 로 쓴다(svgr 없는 시험 환경에서도 같은 그림. 여러 개 그려도 svg 안 id 가 겹치지 않는다)
import profileDefaultUrl from '@/assets/icons/icon_profile_default.svg'
import { cn } from '@/lib/utils'

/**
 * 프로필 사진 한 곳(C-UI3에서 Avatar 와 합침). 사진이 없거나 불러오지 못하면 앱 공통 기본 아바타(주황 사람)를 보인다.
 * 화면마다 기본 사진이 달랐다(회색 원과 주황 사람). 크기·그림자는 className으로 준다.
 * label 이 없으면 꾸밈 그림으로 보고 읽지 않는다(이름이 옆에 글자로 있는 목록).
 */
export function ProfileAvatar({
    src,
    label,
    className,
    loading
}: {
    src?: string | null
    /** 읽어 주는 이름. 예) "김민준 프로필 사진". 옆에 이름 글자가 있으면 비운다 */
    label?: string
    className?: string
    /** 목록처럼 여러 장이면 'lazy'. 비우면 브라우저 기본(바로 받기) */
    loading?: 'lazy' | 'eager'
}) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null)
    const show = Boolean(src) && failedSrc !== src
    if (!show)
        return (
            <img
                src={profileDefaultUrl}
                alt={label ? `${label} 없음` : ''}
                className={cn('shrink-0 rounded-full', className)}
            />
        )
    return (
        <img
            src={src ?? undefined}
            alt={label ?? ''}
            loading={loading}
            decoding="async"
            onError={() => setFailedSrc(src ?? null)}
            className={cn(
                'bg-gray-2 shrink-0 rounded-full object-cover',
                className
            )}
        />
    )
}
