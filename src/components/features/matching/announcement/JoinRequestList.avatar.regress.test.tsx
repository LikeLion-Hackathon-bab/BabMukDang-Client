// C-UX3 회귀: 승인제 신청자 사진 주소가 깨지면 깨진 그림 대신 기본 아바타가 보인다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PostResponse } from '@/apis/dto'

vi.mock('@/query', () => ({
    useGetJoinRequests: () => ({
        isLoading: false,
        isError: false,
        data: [
            {
                requestId: 1,
                memberId: 4,
                name: '강태민',
                profileImageUrl: 'https://cdn.invalid/gone.png',
                requestedAt: '2026-12-08T10:00:00'
            }
        ]
    }),
    useDecideJoinRequest: () => ({
        mutate: vi.fn(),
        isPending: false,
        variables: undefined
    })
}))
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))

import { JoinRequestList } from './JoinRequestList'

afterEach(cleanup)

describe('JoinRequestList 신청자 사진 (C-UX3)', () => {
    it('사진을 못 불러오면 기본 아바타로 바뀐다', () => {
        const { container } = render(
            <JoinRequestList
                announcement={
                    { postId: 2, status: 'OPEN' } as unknown as PostResponse
                }
            />
        )
        expect(screen.getByText('강태민')).toBeTruthy()
        const photo = container.querySelector(
            'img[src="https://cdn.invalid/gone.png"]'
        )
        expect(photo).toBeTruthy()
        fireEvent.error(photo!)
        expect(
            container.querySelector('img[src="https://cdn.invalid/gone.png"]')
        ).toBeNull()
        // 이름은 옆 글자로 읽히므로 그림은 읽지 않는다
        expect(container.querySelector('li img')?.getAttribute('alt')).toBe('')
    })
})
