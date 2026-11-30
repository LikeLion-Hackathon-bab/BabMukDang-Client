import { useState } from 'react'
import { clsx as cn } from 'clsx'

// 회원 사진(없거나 깨지면 이름 첫 글자). 차단 목록·회원 검색·친구 요청함이 같이 쓴다.
export function Avatar({
    url,
    name,
    className
}: {
    url: string | null
    name: string
    /** 크기 클래스(기본 size-40) */
    className?: string
}) {
    const [failed, setFailed] = useState(false)
    const size = className ?? 'size-40'
    if (url && !failed)
        return (
            <img
                src={url}
                alt=""
                onError={() => setFailed(true)}
                className={cn(
                    'bg-gray-2 shrink-0 rounded-full object-cover',
                    size
                )}
            />
        )
    return (
        <span
            aria-hidden="true"
            className={cn(
                'bg-gray-2 text-body2-semibold text-gray-6 flex shrink-0 items-center justify-center rounded-full',
                size
            )}>
            {name.slice(0, 1)}
        </span>
    )
}
