import { useState } from 'react'
import { useRoomParticipants } from '@/contexts/SocketContext'
import { displayName, findPerson, initialColor } from '@/lib/roomPeople'

/** 겹쳐 보이는 최대 사람 수. 넘치면 '+n' */
export const MAX_VISIBLE_PICKERS = 3

// 이 메뉴·식당을 고른 친구들. 방 명단에서 프로필 사진을 찾아 겹쳐 보인다.
// 전에는 id 만 받아 모두 같은 기본 아바타가 떠서 누가 골랐는지 알 수 없었다.
export const FriendProfileList = ({
    selectedUsers
}: {
    selectedUsers: string[]
}) => {
    const people = useRoomParticipants()
    const ids = Array.from(new Set((selectedUsers ?? []).map(String)))
    if (ids.length === 0) return null
    const visible = ids.slice(0, MAX_VISIBLE_PICKERS)
    const more = ids.length - visible.length
    const names = ids.map(id => displayName(people, id, '친구'))
    return (
        <div
            role="img"
            aria-label={`${names.join(', ')} 골랐어요`}
            className="flex flex-row items-center">
            {visible.map((id, i) => (
                <PickerAvatar
                    key={id}
                    userId={id}
                    src={findPerson(people, id)?.userProfileImageURL}
                    name={names[i]}
                    first={i === 0}
                />
            ))}
            {more > 0 && (
                <span
                    aria-hidden="true"
                    className="-ml-6 flex size-20 items-center justify-center rounded-full bg-black/60 text-[10px] leading-none font-bold text-white ring-[1.5px] ring-white">
                    +{more}
                </span>
            )}
        </div>
    )
}

function PickerAvatar({
    userId,
    src,
    name,
    first
}: {
    userId: string
    src?: string
    name: string
    first: boolean
}) {
    const [failed, setFailed] = useState<string | null>(null)
    const base = `${first ? '' : '-ml-6'} size-20 shrink-0 rounded-full ring-[1.5px] ring-white`
    if (src && failed !== src)
        return (
            <img
                src={src}
                alt=""
                aria-hidden="true"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailed(src)}
                className={`${base} bg-gray-2 object-cover`}
            />
        )
    return (
        <span
            aria-hidden="true"
            className={`${base} text-gray-8 flex items-center justify-center text-[10px] leading-none font-bold`}
            style={{ backgroundColor: initialColor(userId) }}>
            {Array.from(name)[0] ?? '?'}
        </span>
    )
}
