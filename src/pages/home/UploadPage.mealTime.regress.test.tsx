// D-04/E-13: 업로드 끼니 기본값은 지금 한국 시각의 끼니이고, 끼니 6개가 다 보인다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/hooks', () => ({
    useBottomNav: () => ({ showBottomNav: () => {}, hideBottomNav: () => {} }),
    useHeader: () => ({ setTitle: () => {}, resetHeader: () => {} })
}))
vi.mock('@/components', () => ({
    MutalButton: ({ text }: { text: string }) => <span>{text}</span>
}))
vi.mock('@/query/friendsQuery', () => ({
    useFriendMeals: () => ({
        data: { data: [] },
        isLoading: false,
        isError: false,
        refetch: vi.fn()
    })
}))

import { useArticleStore } from '@/store/articleStore'
import { UploadPage } from './UploadPage'

const draw = () =>
    render(
        <MemoryRouter>
            <UploadPage />
        </MemoryRouter>
    )
const checked = () =>
    (screen.getAllByRole('radio') as HTMLInputElement[])
        .filter(r => r.checked)
        .map(r => r.value)

describe('UploadPage 끼니 고르기(D-04)', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        useArticleStore.setState({
            image: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
            mealTime: ''
        })
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
    })

    it.each([
        ['2026-12-05T03:10:00Z', '점심', '12:00:00'],
        ['2026-12-05T09:30:00Z', '저녁', '18:00:00'],
        ['2026-12-04T22:30:00Z', '아침', '09:00:00'],
        ['2026-12-05T14:00:00Z', '야식', '20:00:00']
    ])('지금이 %s(UTC)면 %s로 시작한다', (now, label, value) => {
        vi.setSystemTime(new Date(now))
        draw()
        expect(checked()).toEqual([label])
        expect(useArticleStore.getState().mealTime).toBe(value)
    })

    it('끼니 6개가 다 보이고 눌러 고를 수 있다', () => {
        vi.setSystemTime(new Date('2026-12-05T03:10:00Z'))
        draw()
        const radios = screen.getAllByRole('radio') as HTMLInputElement[]
        expect(radios.map(r => r.value)).toEqual([
            '아침',
            '아점',
            '점심',
            '점저',
            '저녁',
            '야식'
        ])
        fireEvent.click(screen.getByLabelText('점저'))
        expect(checked()).toEqual(['점저'])
        expect(useArticleStore.getState().mealTime).toBe('16:00:00')
    })
})

// D-01: 밥약에서 이어 왔을 때 안내 문구는 실제로 채운 것만 말한다
describe('UploadPage 밥약 초안 안내(D-01)', () => {
    const draft = {
        taggedMemberIds: [2],
        mealTime: '18:00:00',
        restaurant: null
    }
    beforeEach(() => {
        useArticleStore.setState({
            image: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
            mealTime: '',
            visibility: 'FRIENDS'
        })
    })
    afterEach(() => {
        cleanup()
        useArticleStore.setState({ draft: null })
    })

    it('태그한 친구가 있으면 친구와 끼니를 채웠다고 한다', () => {
        useArticleStore.setState({ draft })
        draw()
        expect(
            screen.getByText(
                '함께 먹은 밥약의 친구와 끼니를 미리 채웠어요. 바꿔도 돼요.'
            )
        ).toBeTruthy()
    })

    it('태그할 친구가 없으면 끼니만 채웠다고 한다', () => {
        useArticleStore.setState({ draft: { ...draft, taggedMemberIds: [] } })
        draw()
        expect(
            screen.getByText(
                '함께 먹은 밥약의 끼니를 미리 채웠어요. 바꿔도 돼요.'
            )
        ).toBeTruthy()
        expect(screen.queryByText(/친구와 끼니를/)).toBeNull()
    })
})
