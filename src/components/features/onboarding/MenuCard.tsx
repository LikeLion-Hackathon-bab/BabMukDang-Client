import { ThumbImg } from '@/components'
import { FriendProfileList } from './FriendProfileList'
import { pressable } from '@/lib/pressable'

export const MenuCard = ({
    selectedUsers,
    menuName,
    category,
    currentUser,
    onClick
}: {
    selectedUsers?: string[]
    menuName: string
    category: any
    currentUser: string | null
    onClick: () => void
}) => {
    return (
        <div
            className="flex cursor-pointer flex-col items-center justify-center gap-2"
            {...pressable(onClick, {
                label: menuName || '이름 없는 메뉴',
                selected: Boolean(
                    selectedUsers &&
                        currentUser &&
                        selectedUsers.includes(currentUser)
                )
            })}>
            {/* 이미지 */}
            <div
                className={`bg-gray-2 rounded-12 relative flex w-full flex-col items-center justify-center overflow-hidden ${selectedUsers && currentUser && selectedUsers.includes(currentUser) ? 'border-primary-main border-2' : ''}`}>
                <div className="-gap-4 absolute top-8 left-8 z-100 flex h-full w-full flex-row flex-wrap">
                    {/* 사람 프로필 */}
                    <FriendProfileList selectedUsers={selectedUsers || []} />
                </div>
                <ThumbImg
                    item={category}
                    size={120}
                    className="rounded-12"
                    aspectRatio={'6/7'}
                />
            </div>
            {/* 이름 */}
            <div className="text-body2-medium text-gray-7">{menuName}</div>
        </div>
    )
}
