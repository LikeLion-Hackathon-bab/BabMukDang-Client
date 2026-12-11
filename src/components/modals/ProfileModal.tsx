import { COLORS } from '@/constants/colors'
import { DeleteIcon } from '@/assets/icons'

import {
    BaseModal,
    type BaseModalChildrenProps
} from '@/components/modals/BaseModal'

type ProfileModalProps = {
    likes: string[]
    dislikes: string[]
    allergies: string[]
}

export function ProfileModal({
    id,
    onClose,
    onAccept,
    likes,
    dislikes,
    allergies
}: BaseModalChildrenProps & ProfileModalProps) {
    return (
        <BaseModal
            id={id}
            ariaLabel="음식 취향 전체 보기"
            onClose={onClose}
            onAccept={onAccept}>
            <ProfileModalContent
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
            />
        </BaseModal>
    )
}

function ProfileModalContent({
    onClose,
    likes,
    dislikes,
    allergies
}: BaseModalChildrenProps & ProfileModalProps) {
    return (
        <div className="rounded-16 relative bg-white px-16 py-16">
            {/* 아이콘 자리(위·오른쪽 16px)는 그대로, 누르는 영역만 44px(A4) */}
            <button
                type="button"
                onClick={onClose}
                className="absolute top-4 right-4 flex size-44 items-center justify-center"
                aria-label="닫기">
                <DeleteIcon
                    strokecolor={COLORS.gray5}
                    className="size-20"
                />
            </button>
            <div className="flex flex-col gap-32">
                {/* 좋아하는 메뉴 */}
                <div className="flex flex-col items-baseline gap-9">
                    <span className="text-caption-medium text-primary-700">
                        좋아해요!
                    </span>
                    <div className="flex flex-wrap justify-center gap-4">
                        {likes.length === 0 && (
                            <span className="text-caption-medium text-gray-5">
                                아직 고른 메뉴가 없어요
                            </span>
                        )}
                        {likes.map((menu, index) => (
                            <span
                                key={index}
                                className="text-caption-medium text-primary-800 bg-primary-200 rounded-full border px-8 py-3"
                                style={{ fontSize: 13 }}>
                                {menu}
                            </span>
                        ))}
                    </div>
                </div>
                {/* 못먹는 메뉴 */}
                <div className="flex flex-col items-baseline gap-9">
                    <span className="text-caption-medium text-gray-6">
                        못 먹어요!
                    </span>
                    <div className="flex flex-wrap justify-center gap-4">
                        {dislikes.length + allergies.length === 0 && (
                            <span className="text-caption-medium text-gray-5">
                                아직 고른 메뉴가 없어요
                            </span>
                        )}
                        {[...dislikes, ...allergies].map((menu, index) => (
                            <span
                                key={index}
                                className="text-caption-medium text-gray-6 bg-gray-2 rounded-full border px-8 py-3"
                                style={{ fontSize: 13 }}>
                                {menu}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}
