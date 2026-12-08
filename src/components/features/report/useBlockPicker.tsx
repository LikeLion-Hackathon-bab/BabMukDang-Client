import { useState } from 'react'

import { ConfirmDialog } from '@/components/shared/SheetDialog'
import { useBlockMember } from '@/query/reportQuery'
import { BLOCK_CONFIRM_DESCRIPTION, blockErrorMessage } from '@/lib/reportCopy'
import { useNoticeStore } from '@/store/noticeStore'

export interface BlockPick {
    memberId: number
    name: string
}

// 글·댓글·밥약처럼 여러 사람이 보이는 곳에서 고른 사람을 차단한다(E-06).
// 차단 목록을 미리 받지 않는다: 차단한 사람의 글·댓글은 이미 보이지 않는다.
// 확인 창을 꼭 거친다. notify 를 주면 그쪽으로 안내한다(아래 입력칸이 토스트를 가리는 곳).
export function useBlockPicker({
    onBlocked,
    notify
}: {
    onBlocked?: (pick: BlockPick) => void
    notify?: (message: string) => void
} = {}) {
    const show = useNoticeStore(state => state.show)
    const block = useBlockMember()
    const [pick, setPick] = useState<BlockPick | null>(null)
    const [error, setError] = useState<string | null>(null)

    const close = () => {
        setPick(null)
        setError(null)
    }
    const confirm = () => {
        if (!pick || block.isPending) return
        const target = pick
        block.mutate(target.memberId, {
            onSuccess: () => {
                close()
                ;(notify ?? show)(`${target.name}님을 차단했어요.`)
                onBlocked?.(target)
            },
            onError: err => setError(blockErrorMessage(err))
        })
    }

    const ui = pick ? (
        <ConfirmDialog
            title={`${pick.name}님을 차단할까요?`}
            description={BLOCK_CONFIRM_DESCRIPTION}
            confirmText="차단하기"
            danger
            pending={block.isPending}
            error={error}
            onConfirm={confirm}
            onClose={close}
        />
    ) : null

    return { openBlock: setPick, blockUi: ui }
}
