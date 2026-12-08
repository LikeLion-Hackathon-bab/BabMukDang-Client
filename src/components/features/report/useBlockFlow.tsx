import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ConfirmDialog } from '@/components/shared/SheetDialog'
import {
    useBlockMember,
    useBlocks,
    useUnblockMember
} from '@/query/reportQuery'
import { BLOCK_CONFIRM_DESCRIPTION, blockErrorMessage } from '@/lib/reportCopy'
import { useNoticeStore } from '@/store/noticeStore'

// 다른 회원 차단·해제. 차단 목록(GET /blocks)에 있으면 '차단 해제'로 보인다.
// 차단하면 그 회원 화면에 남을 이유가 없어 안내를 띄우고 뒤로 간다.
export function useBlockFlow(memberId: number, name: string, enabled = true) {
    const navigate = useNavigate()
    const show = useNoticeStore(state => state.show)
    const blocks = useBlocks(enabled)
    const block = useBlockMember()
    const unblock = useUnblockMember()
    const [confirming, setConfirming] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const blocked = Boolean(
        blocks.data?.data.some(item => item.memberId === memberId)
    )
    const pending = block.isPending || unblock.isPending

    const close = () => {
        setConfirming(false)
        setError(null)
    }
    const confirm = () => {
        if (pending) return
        if (blocked) {
            unblock.mutate(memberId, {
                onSuccess: () => {
                    close()
                    show(`${name}님 차단을 풀었어요.`)
                },
                onError: () =>
                    setError(
                        '차단을 풀지 못했어요. 잠시 후 다시 시도해 주세요.'
                    )
            })
            return
        }
        block.mutate(memberId, {
            onSuccess: () => {
                close()
                show(`${name}님을 차단했어요.`)
                navigate(-1)
            },
            onError: err => setError(blockErrorMessage(err))
        })
    }

    const ui = confirming ? (
        <ConfirmDialog
            title={
                blocked ? `${name}님 차단을 풀까요?` : `${name}님을 차단할까요?`
            }
            description={
                blocked
                    ? '차단을 풀면 다시 서로의 글과 댓글이 보여요.'
                    : BLOCK_CONFIRM_DESCRIPTION
            }
            confirmText={blocked ? '차단 해제' : '차단하기'}
            danger={!blocked}
            pending={pending}
            error={error}
            onConfirm={confirm}
            onClose={close}
        />
    ) : null

    return {
        blocked,
        blockLabel: blocked ? '차단 해제' : '차단하기',
        openBlock: () => setConfirming(true),
        blockUi: ui
    }
}
