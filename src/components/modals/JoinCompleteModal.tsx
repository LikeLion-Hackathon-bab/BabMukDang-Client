import { BellColorIcon, DeleteIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'

import {
    BaseModal,
    BaseModalChildrenProps
} from '@/components/modals/BaseModal'
import { MutalButtonSmall } from '@/components/shared/MutalButton'

type JoinCompleteModalProps = {
    title: string
    description: string
    acceptText: string
    announcementId?: string
    // 주 버튼을 잠시 막는다(모집이 끝났는지 확인하는 중 등)
    busy?: boolean
}

export function JoinCompleteModal({
    open,
    id,
    onClose,
    onAccept,
    title,
    announcementId,
    description,
    acceptText,
    busy
}: JoinCompleteModalProps & BaseModalChildrenProps) {
    return (
        <BaseModal
            open={open}
            id={id}
            onClose={onClose}
            onAccept={onAccept}>
            <JoinCompleteModalContent
                title={title}
                description={description}
                acceptText={acceptText}
                announcementId={announcementId}
                onAccept={onAccept}
                busy={busy}
            />
        </BaseModal>
    )
}

function JoinCompleteModalContent({
    titleId,
    onClose,
    onAccept,
    title,
    description,
    acceptText,
    announcementId,
    busy
}: BaseModalChildrenProps & JoinCompleteModalProps) {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto w-full max-w-400 bg-white px-20 py-24">
            <div className="flex flex-col items-center gap-20">
                {/* Close icon */}
                {/* 아이콘은 16px 그대로, 누르는 영역만 44px. 음수 여백으로 보이는 위치는 그대로 둔다(A4) */}
                <button
                    type="button"
                    onClick={onClose}
                    className="-m-14 flex min-h-44 min-w-44 items-center justify-center self-end"
                    aria-label="닫기">
                    <DeleteIcon strokecolor={COLORS.gray5} />
                </button>

                {/* 확인이 끝나 제목이 바뀌면(참여했어요 → 모집 완료) 화면 읽기 프로그램이 다시 읽는다 */}
                <div
                    aria-live="polite"
                    className="flex flex-col items-center gap-8">
                    <span
                        id={titleId}
                        className="text-title2-bold text-center text-black">
                        {title}
                    </span>
                    <span className="text-body2-semibold text-gray-6 text-center">
                        {description}
                    </span>
                </div>

                {/* Illustration */}
                {/* 참여가 끝난 순간 종이 한 번 흔들린다 */}
                <BellColorIcon className="motion-ring mb-8" />

                {/* CTA */}
                <MutalButtonSmall
                    text={acceptText}
                    busy={busy}
                    onClick={() => onAccept?.(announcementId)}
                />
            </div>
        </div>
    )
}
