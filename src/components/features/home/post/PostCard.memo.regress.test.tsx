// C-PF9 회귀: 홈 피드가 다음 쪽을 받아 목록이 길어져도, 이미 그린 카드(같은 글 객체)는 다시 그리지 않는다.
// 예전에는 쪽마다 모든 카드가 다시 그려져 200개까지 내리면 렌더가 10만 번을 넘었다.
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const headerRenders: number[] = []
vi.mock('./PostCardHeader', () => ({
    PostCardHeader: ({ postId }: { postId: number }) => {
        headerRenders.push(postId)
        return <div>{postId}</div>
    }
}))
vi.mock('./PostCardContent', () => ({ PostCardContent: () => <div /> }))
vi.mock('./PostCardFooter', () => ({ PostCardFooter: () => <div /> }))

import { PostCard } from './PostCard'

const post = (articleId: number) => ({
    articleId,
    authorId: 2,
    authorUsername: '서은우',
    imageUrl: `http://cdn.qa.test/${articleId}.jpg`,
    mealDate: '2026-12-11',
    mealTime: '12:00:00',
    restaurantName: null,
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    createdAt: '2026-12-11T12:00:00',
    expiresAt: '2026-12-12T12:00:00',
    taggedMemberIds: []
})

function Feed({ posts }: { posts: ReturnType<typeof post>[] }) {
    return (
        <>
            {posts.map((p, i) => (
                <PostCard
                    key={p.articleId}
                    post={p}
                    isComment={false}
                    priority={i === 0}
                    deferImage={false}
                />
            ))}
        </>
    )
}

afterEach(() => {
    cleanup()
    headerRenders.length = 0
})

describe('PostCard 다시 그리기(C-PF9)', () => {
    it('다음 쪽이 붙어도 이미 있던 카드는 다시 그리지 않는다', () => {
        const first = Array.from({ length: 10 }, (_, i) => post(i + 1))
        const { rerender } = render(<Feed posts={first} />)
        expect(headerRenders).toHaveLength(10)

        headerRenders.length = 0
        const second = [
            ...first,
            ...Array.from({ length: 10 }, (_, i) => post(i + 11))
        ]
        rerender(<Feed posts={second} />)
        // 새로 붙은 10개만 그린다
        expect(headerRenders).toEqual(
            Array.from({ length: 10 }, (_, i) => i + 11)
        )
    })

    it('글 내용이 바뀐 카드(새 객체)는 다시 그린다', () => {
        const posts = [post(1), post(2)]
        const { rerender } = render(<Feed posts={posts} />)
        headerRenders.length = 0
        rerender(<Feed posts={[{ ...posts[0], likeCount: 1 }, posts[1]]} />)
        expect(headerRenders).toEqual([1])
    })
})
