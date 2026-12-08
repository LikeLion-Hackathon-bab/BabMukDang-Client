// C-03: 그룹 초대 고르기 모드에서 작은 체크 상자만 눌러야 했고, 이름을 누르면 프로필로 넘어갔다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { FriendCard } from './InvitationFriendCard'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

afterEach(cleanup)

const friend = {
    memberId: 7,
    userName: '한지우',
    profileImageUrl: '',
    hungry: true,
    label: ''
}

describe('친구 카드 고르기 모드', () => {
    it('줄 어디를 눌러도 고르고, 프로필 링크는 없다', () => {
        const onPick = vi.fn()
        render(
            <FriendCard
                friend={friend}
                picking
                onPick={onPick}
            />,
            { wrapper: MemoryRouter }
        )
        expect(screen.queryByRole('link')).toBeNull()
        fireEvent.click(screen.getByText('한지우'))
        expect(onPick).toHaveBeenCalledTimes(1)
        // 초점을 받는 체크 상자에 아래 버튼만큼 스크롤 여백을 둔다
        expect(
            screen.getByRole('checkbox', { name: '한지우 그룹 초대에 넣기' })
                .className
        ).toContain('scroll-mb-120')
    })

    it('고르기 모드가 아니면 프로필 보기와 초대장 보내기 링크가 그대로 있다', () => {
        render(<FriendCard friend={friend} />, { wrapper: MemoryRouter })
        expect(
            screen
                .getByRole('link', { name: '한지우 프로필 보기' })
                .getAttribute('href')
        ).toBe('/friend-profile?memberId=7')
        expect(
            screen.getByRole('link', { name: '한지우에게 초대장 보내기' })
        ).toBeTruthy()
        expect(screen.queryByRole('checkbox')).toBeNull()
    })

    it('시연용 친구는 고르기 모드에서도 고를 수 없다', () => {
        render(
            <FriendCard
                friend={{ ...friend, memberId: 0 }}
                picking
            />,
            { wrapper: MemoryRouter }
        )
        expect(screen.queryByRole('checkbox')).toBeNull()
        expect(screen.getByText('시연용 친구예요')).toBeTruthy()
    })
})
