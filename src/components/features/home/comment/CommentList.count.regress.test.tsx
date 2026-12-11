// C-UX10: 댓글을 아직 못 받았으면 '댓글 · 0' 대신 숫자를 숨긴다.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CommentList } from './CommentList'

afterEach(cleanup)

const noop = () => {}

describe('댓글 수', () => {
    it('null 이면 숫자를 보이지 않는다', () => {
        render(
            <CommentList
                comments={[]}
                totalCommentCount={null}
                onClickReply={noop}
                onDelete={noop}
            />
        )
        expect(screen.getByText('댓글')).toBeTruthy()
        expect(screen.queryByText(/·/)).toBeNull()
    })

    it('받은 뒤에는 0 도 보인다', () => {
        render(
            <CommentList
                comments={[]}
                totalCommentCount={0}
                onClickReply={noop}
                onDelete={noop}
            />
        )
        expect(screen.getByText('· 0')).toBeTruthy()
    })
})
