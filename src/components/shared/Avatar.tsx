import { useState } from 'react'
import { clsx as cn } from 'clsx'
// 그림 파일을 <img> 로 쓴다(컴포넌트로 바꾸는 svgr 없이도 같은 그림, 시험 환경 포함)
import profileDefaultUrl from '@/assets/icons/icon_profile_default.svg'

// 회원 사진(없거나 깨지면 앱 공통 기본 아바타 주황 사람, ProfileAvatar 와 같은 모양, DS-26 DV1-9).
// 차단 목록·회원 검색·친구 요청함이 같이 쓴다. 이름은 옆에 글자로 있으므로 그림은 읽지 않는다.
export function Avatar({
    url,
    className
}: {
    url: string | null
    /** 이름은 옆 글자로 읽힌다. 예전 첫 글자 모양 대신 공통 그림을 써서 지금은 쓰지 않는다 */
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
        <img
            src={profileDefaultUrl}
            alt=""
            className={cn('shrink-0 rounded-full', size)}
        />
    )
}
