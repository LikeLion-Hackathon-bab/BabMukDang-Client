import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', () => {
    const I = () => <svg />
    return {
        CommentIcon: I,
        ProfileDefaultIcon: I,
        RepplyIcon: I,
        KebabIcon: I
    }
})
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: '1' }) }))
vi.mock('@/components', async () => ({
    KebabButton: (await import('@/components/shared/KebabButton')).KebabButton
}))

import { CommentItem } from './CommentItem'
import { ReplyCommentItem } from './ReplyCommentItem'

const base = {
    commentAuthorName: '김민준',
    comment: '맛있겟다',
    createdAt: '2026-11-29T12:00:00',
    authorId: 1,
    onClickReply: vi.fn(),
    onDelete: vi.fn()
}

const openMenu = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }))

describe('남의 댓글 메뉴에서 차단(E-06)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('댓글과 답글 메뉴에 신고하기와 ○○님 차단하기가 있다', () => {
        const onBlock = vi.fn()
        render(
            <>
                <CommentItem
                    {...base}
                    authorId={2}
                    onReport={vi.fn()}
                    onBlock={onBlock}
                />
                <ReplyCommentItem
                    {...base}
                    commentAuthorName="이서준"
                    authorId={3}
                    onReport={vi.fn()}
                    onBlock={onBlock}
                />
            </>
        )
        openMenu('김민준님 댓글 더보기')
        expect(screen.getByRole('menuitem', { name: '신고하기' })).toBeTruthy()
        fireEvent.click(
            screen.getByRole('menuitem', { name: '김민준님 차단하기' })
        )
        openMenu('이서준님 댓글 더보기')
        fireEvent.click(
            screen.getByRole('menuitem', { name: '이서준님 차단하기' })
        )
        expect(onBlock).toHaveBeenCalledTimes(2)
    })
})

describe('댓글 고치기와 지운 댓글 자리(#346)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('내 댓글 메뉴에 수정하기·삭제하기가 있고, 고친 내용을 앞뒤 공백 없이 보낸다', async () => {
        const onEdit = vi.fn(async () => undefined)
        render(
            <CommentItem
                {...base}
                onEdit={onEdit}
            />
        )
        openMenu('내 댓글 더보기')
        expect(screen.getByRole('menuitem', { name: '삭제하기' })).toBeTruthy()
        fireEvent.click(screen.getByRole('menuitem', { name: '수정하기' }))

        const box = screen.getByRole('textbox', {
            name: '김민준님 댓글 고치기'
        })
        const save = screen.getByRole('button', { name: '저장' })
        expect((save as HTMLButtonElement).disabled).toBe(true) // 바뀐 게 없으면 막음
        fireEvent.change(box, { target: { value: '   ' } })
        expect((save as HTMLButtonElement).disabled).toBe(true) // 빈칸도 막음
        fireEvent.change(box, { target: { value: ' 맛있겠다 ' } })
        fireEvent.click(save)

        await waitFor(() => expect(onEdit).toHaveBeenCalledWith('맛있겠다'))
        await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
    })

    it('저장이 실패하면 쓰던 글을 그대로 둔다', async () => {
        const onEdit = vi.fn(async () => {
            throw new Error('fail')
        })
        render(
            <CommentItem
                {...base}
                onEdit={onEdit}
            />
        )
        openMenu('내 댓글 더보기')
        fireEvent.click(screen.getByRole('menuitem', { name: '수정하기' }))
        const box = screen.getByRole('textbox')
        fireEvent.change(box, { target: { value: '고친 글' } })
        fireEvent.click(screen.getByRole('button', { name: '저장' }))
        await waitFor(() => expect(onEdit).toHaveBeenCalled())
        expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(
            '고친 글'
        )
    })

    it('Esc 를 누르면 고치기를 그만둔다', () => {
        render(
            <CommentItem
                {...base}
                onEdit={vi.fn()}
            />
        )
        openMenu('내 댓글 더보기')
        fireEvent.click(screen.getByRole('menuitem', { name: '수정하기' }))
        fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' })
        expect(screen.queryByRole('textbox')).toBeNull()
        expect(screen.getByText('맛있겟다')).toBeTruthy()
    })

    it('남의 댓글에는 수정하기가 없다', () => {
        render(
            <CommentItem
                {...base}
                authorId={2}
                onEdit={vi.fn()}
                onReport={vi.fn()}
            />
        )
        openMenu('김민준님 댓글 더보기')
        expect(screen.queryByRole('menuitem', { name: '수정하기' })).toBeNull()
        expect(screen.getByRole('menuitem', { name: '신고하기' })).toBeTruthy()
    })

    it('고친 댓글은 날짜 옆에 수정됨', () => {
        render(
            <ReplyCommentItem
                {...base}
                editedAt="2026-11-29T12:30:00"
            />
        )
        expect(screen.getByText(/· 수정됨/)).toBeTruthy()
    })

    it('지운 댓글 자리는 글쓴이·답글 버튼·메뉴 없이 안내만', () => {
        render(
            <CommentItem
                {...base}
                commentAuthorName=""
                comment=""
                deleted
            />
        )
        expect(screen.getByText('삭제된 댓글이에요.')).toBeTruthy()
        expect(screen.queryAllByRole('button')).toHaveLength(0)
    })
})
