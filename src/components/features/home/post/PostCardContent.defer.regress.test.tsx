import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/assets/icons', () => ({
    CommentIcon: () => null,
    HeartFilledIcon: () => null,
    HeartWhiteIcon: () => null
}))
vi.mock('@/query', () => ({
    useLikeArticle: () => ({ mutate: () => {}, isPending: false })
}))

import { PostCardContent } from './PostCardContent'

afterEach(cleanup)

const draw = (p: { deferImage?: boolean; onImageSettled?: () => void }) =>
    render(
        <MemoryRouter>
            <PostCardContent
                postImageUrl="https://cdn.example/p.jpg"
                postId={1}
                mealTime="12:00:00"
                likedByMe={false}
                likeCount={0}
                commentCount={0}
                {...p}
            />
        </MemoryRouter>
    )

// C-PF7: 미룬 카드는 사진 요청을 만들지 않고, 첫 카드는 사진이 오면 알린다
describe('피드 사진 미루기(C-PF7)', () => {
    it('미루는 동안에는 img 를 그리지 않는다(요청 없음). 누르면 상세로 가는 버튼은 그대로다', () => {
        draw({ deferImage: true })
        expect(screen.queryByAltText('밥 인증 사진')).toBeNull()
        expect(
            screen.getByRole('button', { name: '밥 인증 상세 보기' })
        ).toBeTruthy()
    })

    it('사진을 받으면(실패 포함) onImageSettled 를 부른다', () => {
        const settled = vi.fn()
        draw({ onImageSettled: settled })
        const img = screen.getByAltText('밥 인증 사진')
        fireEvent.load(img)
        fireEvent.error(img)
        expect(settled).toHaveBeenCalledTimes(2)
    })
})
