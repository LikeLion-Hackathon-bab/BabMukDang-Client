// C-QA8: 그룹 초대에서 다 찬 뒤 친구를 또 누르면 아무 반응이 없었다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

import { FriendListSection } from './FriendListSection'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

afterEach(cleanup)

const names = ['가람', '나래', '다온', '라온', '마루', '바다']
const friends = names.map((userName, i) => ({
    memberId: i + 1,
    userName,
    profileImageUrl: '',
    hungry: true,
    label: ''
}))

describe('그룹 초대 인원 한도(C-QA8)', () => {
    it('5명 뒤 6번째를 누르면 고르지 않고 까닭을 알린다. 한 명 빼면 다시 고를 수 있다', () => {
        render(<FriendListSection friendList={friends} />, {
            wrapper: MemoryRouter
        })
        fireEvent.click(
            screen.getByRole('button', { name: '여러 명 함께 초대' })
        )
        const box = (name: string) =>
            screen.getByRole('checkbox', { name: `${name} 그룹 초대에 넣기` })
        names.slice(0, 5).forEach(n => fireEvent.click(box(n)))
        fireEvent.click(box('바다'))
        expect((box('바다') as HTMLInputElement).checked).toBe(false)
        expect(screen.getByRole('status').textContent).toContain(
            '5명까지만 고를 수 있어요'
        )
        fireEvent.click(box('가람'))
        fireEvent.click(box('바다'))
        expect((box('바다') as HTMLInputElement).checked).toBe(true)
        expect(screen.getByRole('status').textContent).toContain('5명 골랐어요')
    })
})
