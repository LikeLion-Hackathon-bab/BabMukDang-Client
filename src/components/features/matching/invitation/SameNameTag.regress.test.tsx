// C-05·A-07·D-10: 닉네임이 같은 회원을 검색·초대 고르기·약속 상세에서 구분할 수 없었다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { FriendListSection } from './FriendListSection'
import { MemberRow } from '@/components/features/friend/MemberRow'
import { memberTag } from '@/lib/memberTag'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/components/features/friend/RelationButtons', () => ({
    RelationButtons: () => null
}))

afterEach(cleanup)

const friend = (memberId: number, userName: string) => ({
    memberId,
    userName,
    profileImageUrl: '',
    hungry: true,
    label: ''
})

describe('같은 닉네임 구분 번호', () => {
    it('초대 고르기에서 이름이 같은 친구에게만 번호를 붙이고, 체크 상자 이름에도 넣는다', () => {
        render(
            <FriendListSection
                friendList={[
                    friend(11, '한지우'),
                    friend(12, '한지우'),
                    friend(13, '김서윤')
                ]}
            />,
            { wrapper: MemoryRouter }
        )
        expect(screen.getByText(memberTag(11))).toBeTruthy()
        expect(screen.getByText(memberTag(12))).toBeTruthy()
        expect(screen.queryByText(memberTag(13))).toBeNull()
        fireEvent.click(
            screen.getByRole('button', { name: '여러 명 함께 초대' })
        )
        expect(
            screen.getByRole('checkbox', {
                name: `한지우 ${memberTag(12)} 그룹 초대에 넣기`
            })
        ).toBeTruthy()
        expect(
            screen.getByRole('checkbox', { name: '김서윤 그룹 초대에 넣기' })
        ).toBeTruthy()
    })

    it('회원 검색 결과에는 늘 번호를 붙인다', () => {
        render(
            <ul>
                <MemberRow
                    member={{
                        memberId: 42,
                        nickname: '한지우',
                        profileImageUrl: null,
                        relation: 'NONE',
                        requestId: null,
                        mutualFriendCount: 0
                    }}
                />
            </ul>,
            { wrapper: MemoryRouter }
        )
        expect(screen.getByText(memberTag(42))).toBeTruthy()
    })
})
