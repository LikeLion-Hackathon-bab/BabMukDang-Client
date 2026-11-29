// F12·F19 회귀: 게시물 머리에 태그 친구 칩("@이름", 2명 넘으면 "외 N인"), 사진 위 식사 시간 칩,
// 아래 식당 카드(이름·분류·주소)를 응답에 있는 값만으로 그린다. 없는 값은 줄째 숨긴다.
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const names: Record<number, string> = {
    1: '김민준',
    2: '서은우',
    3: '최강',
    4: '김성휘',
    5: '고수아',
    6: '유가은',
    7: '박지윤'
}
vi.mock('@/assets/icons', () => {
    const I = () => <svg />
    return {
        HeartIcon: I,
        CommentIcon: I,
        HeartFilledIcon: I,
        HeartWhiteIcon: I,
        LocationGrayIcon: I,
        ProfileDefaultIcon: I,
        KebabIcon: I
    }
})
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: '1' }) }))
vi.mock('@/query', () => ({
    useLikeArticle: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteArticle: () => ({ mutate: vi.fn(), isPending: false }),
    useChangeArticleVisibility: () => ({ mutate: vi.fn(), isPending: false }),
    useHideArticleInMyFeed: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUndoHideInMyFeed: () => vi.fn(),
    useGetProfiles: (ids: number[]) => ({
        data: ids.map(id => ({ memberId: id, username: names[id] }))
    })
}))
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))
vi.mock('@/components', async () => ({
    TagPerson: (await import('@/components/shared/TagPerson')).TagPerson,
    KebabButton: () => <button type="button">더보기</button>
}))

// 남의 글 ⋮(신고) 시트는 이 시험과 상관없어 비운다
vi.mock('@/components/features/report/useReportFlow', () => ({
    useReportFlow: () => ({ openReport: vi.fn(), reportUi: null })
}))

import { PostCard } from './PostCard'

const base = {
    articleId: 1,
    authorId: 2,
    authorUsername: '서은우',
    imageUrl: 'http://cdn.qa.test/a.png',
    mealDate: '2026-11-28',
    mealTime: '12:00:00' as string | { hour: number; minute: number },
    restaurantName: '맛있는 무화과' as string | null,
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    createdAt: '2026-11-28T12:00:00',
    expiresAt: '2026-11-29T12:00:00',
    taggedMemberIds: [] as number[]
}
const draw = (post: Partial<typeof base> & Record<string, unknown>) =>
    render(
        <MemoryRouter>
            <PostCard post={{ ...base, ...post }} />
        </MemoryRouter>
    )
const tags = () =>
    screen.queryByRole('list', { name: '함께 먹은 친구' })
        ? within(screen.getByRole('list', { name: '함께 먹은 친구' }))
              .getAllByRole('listitem')
              .map(li => li.textContent)
        : []

describe('PostCard 시안(1060:14145)', () => {
    afterEach(cleanup)

    it('남이 나를 태그한 글은 내 화면에도 "@나"가 보인다', () => {
        draw({ authorId: 2, taggedMemberIds: [1, 5] })
        expect(tags()).toEqual(['@김민준', '@고수아'])
    })

    it('작성자가 자기 자신을 태그한 값만 뺀다', () => {
        draw({ authorId: 1, authorUsername: '김민준', taggedMemberIds: [1, 5] })
        expect(tags()).toEqual(['@고수아'])
        cleanup()
        draw({ authorId: 2, taggedMemberIds: [2, 5] })
        expect(tags()).toEqual(['@고수아'])
        cleanup()
        // 뺀 뒤 남은 사람으로 '외 N인'을 센다
        draw({ authorId: 2, taggedMemberIds: [2, 4, 3, 5] })
        expect(tags()).toEqual(['@김성휘', '@최강 외 1인'])
    })

    it('태그 2명은 "@이름" 칩 두 개', () => {
        draw({ taggedMemberIds: [5, 6] })
        expect(tags()).toEqual(['@고수아', '@유가은'])
    })

    it('태그가 2명을 넘으면 "@첫째" "@둘째 외 N인"', () => {
        draw({ taggedMemberIds: [4, 3, 5, 6, 7] })
        expect(tags()).toEqual(['@김성휘', '@최강 외 3인'])
    })

    it('태그가 없으면 칩 목록이 없다', () => {
        draw({ taggedMemberIds: [] })
        expect(tags()).toEqual([])
    })

    it.each([
        ['12:00:00', '점심'],
        ['18:00', '저녁'],
        [{ hour: 9, minute: 0 }, '아침']
    ])('식사 시간 %o → "%s" 칩', (mealTime, label) => {
        draw({ mealTime })
        expect(screen.getByText(label)).toBeTruthy()
    })

    it('선택지에 없는 식사 시간은 빈 칩을 그리지 않는다', () => {
        const { container } = draw({ mealTime: '12:30:00' })
        for (const t of ['아침', '아점', '점심', '점저', '저녁', '야식'])
            expect(screen.queryByText(t)).toBeNull()
        expect(container.querySelector('.rounded-full.px-12.py-4')).toBeNull()
    })

    it('식당 카드: 분류·주소가 있으면 보이고 거리는 근거 없으면 숨긴다', () => {
        draw({
            restaurant: {
                placeName: '맛있는 무화과',
                categoryName: '음식점 > 양식 > 샐러드',
                roadAddressName: '서울 노원구 공릉동 32-2'
            }
        })
        const card = screen.getByRole('region', { name: '식당 맛있는 무화과' })
        expect(within(card).getByText('샐러드')).toBeTruthy()
        expect(within(card).getByText('서울 노원구 공릉동 32-2')).toBeTruthy()
        expect(within(card).queryByText(/^\d+(m|\.\dkm)$/)).toBeNull()
    })

    it('식당 카드: 응답 거리(distance)가 있으면 "500m"', () => {
        draw({
            restaurant: {
                placeName: '맛있는 무화과',
                distance: '500',
                roadAddressName: '서울 노원구 공릉동 32-2'
            }
        })
        expect(screen.getByText('500m')).toBeTruthy()
    })

    it('식당 카드: 피드 요약처럼 이름만 있으면 분류·위치 줄을 숨긴다', () => {
        draw({ restaurantName: '맛있는 무화과' })
        const card = screen.getByRole('region', { name: '식당 맛있는 무화과' })
        expect(card.querySelectorAll('p')).toHaveLength(1)
    })

    it('식당 이름이 없으면 카드 자체가 없다', () => {
        draw({ restaurantName: null })
        expect(screen.queryByRole('region')).toBeNull()
    })

    it('나만 보기 글은 머리에 "나만 보기" 표시, 친구 공개 글은 없음(#347)', () => {
        draw({ visibility: 'PRIVATE' })
        expect(screen.getByText('나만 보기')).toBeTruthy()
        cleanup()
        draw({ visibility: 'FRIENDS' })
        expect(screen.queryByText('나만 보기')).toBeNull()
    })
})
