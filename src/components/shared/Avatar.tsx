import { ProfileAvatar } from './ProfileAvatar'

// 목록 한 줄의 회원 사진(차단 목록·회원 검색·친구 요청함). 이름은 옆 글자로 읽히므로 그림은 읽지 않는다.
// 모양·기본 그림은 ProfileAvatar 하나에서 정한다(C-UI3). 여기서는 목록 기본 크기(size-40)만 둔다.
// 목록 줄마다 하나씩 그려 수십 장이 될 수 있어 화면 밖 사진은 늦게 받는다(C-CL1). 기본 그림(앱 안 svg)은 그대로 받는다.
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
    return (
        <ProfileAvatar
            src={url}
            className={className ?? 'size-40'}
            loading="lazy"
        />
    )
}
