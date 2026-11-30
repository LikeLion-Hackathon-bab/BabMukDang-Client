import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PostResponse } from '@/apis/dto'
import { CloseAnnouncementCard } from './CloseAnnouncementCard'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

const post = (participants: { name: string }[]) =>
    ({
        postId: 1,
        author: { authorId: 1, name: '김밥' },
        message: '잠실',
        location: '잠실역',
        meetingAt: '2099-12-01T11:00:00',
        expiredAt: '2099-12-01T10:00:00',
        targetCount: 0,
        status: 'OPEN',
        participants
    }) as unknown as PostResponse

afterEach(cleanup)

describe('나의 공고 카드 함께 하는 친구', () => {
    it('참여자가 없으면 빈 상자 대신 안내 문구를 보여 준다', () => {
        render(<CloseAnnouncementCard announcement={post([])} />)
        expect(screen.getByText('아직 참여한 친구가 없어요')).toBeTruthy()
        expect(screen.queryByRole('list')).toBeNull()
    })

    it('참여자가 있으면 이름 목록을 보여 준다', () => {
        render(
            <CloseAnnouncementCard
                announcement={post([{ name: '라면' }, { name: '우동' }])}
            />
        )
        const list = screen.getByRole('group', { name: '함께 하는 친구' })
        expect(list.textContent).toContain('라면')
        expect(list.textContent).toContain('우동')
        expect(screen.queryByText('아직 참여한 친구가 없어요')).toBeNull()
    })
})
