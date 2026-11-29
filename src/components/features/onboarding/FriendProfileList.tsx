import { ProfileAvatar } from '@/components/shared/ProfileAvatar'

// 이 메뉴·식당을 고른 친구들. 지금은 고른 사람의 id만 알아서 공통 기본 아바타를 보인다.
// 전에는 외부 무작위 사진(picsum.photos)을 띄워 남의 사진처럼 보였다.
export const FriendProfileList = ({
    selectedUsers
}: {
    selectedUsers: string[]
}) => {
    return (
        <>
            {selectedUsers?.map((userId, i) => (
                <ProfileAvatar
                    key={`${userId}-${i}`}
                    label="고른 친구 프로필 사진"
                    className="size-20"
                />
            ))}
        </>
    )
}
