// C-MX1 회귀: 같이 먹은 메뉴 찾기(allowCustom=false)를 더하면서 대표 메뉴 찾기의
// "적은 이름 그대로 기록하기"(#454)가 사라지지 않아야 한다.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/menuCategories', () => ({
    loadMenuCategories: () =>
        Promise.resolve([
            {
                id: '10014001',
                name: '탕수육',
                aspectRatio: 1,
                placeholder: { blurhash: '', thumbhashDataURL: '' },
                images: { src: '/menu/p/10014001.webp', avifSrcset: '' }
            }
        ])
}))

import {
    MENU_SEARCH_EMPTY_COPY,
    MENU_SEARCH_NO_RESULT_COPY,
    MenuSearchPanel
} from './MenuSearchPanel'

afterEach(cleanup)

async function search(value: string, props = {}) {
    render(
        <MenuSearchPanel
            onPick={vi.fn()}
            {...props}
        />
    )
    await act(async () => {})
    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value } })
    return input
}

describe('MenuSearchPanel 직접 적기', () => {
    it('기본(대표 메뉴)은 목록에 없으면 적은 이름 그대로 기록할 수 있다', async () => {
        await search('시나몬 와플')
        expect(screen.getByLabelText('메뉴 이름으로 찾기')).toBeTruthy()
        expect(screen.getByText(MENU_SEARCH_EMPTY_COPY)).toBeTruthy()
        expect(
            screen.getByRole('button', {
                name: '‘시나몬 와플’ 그대로 기록하기'
            })
        ).toBeTruthy()
    })

    it('allowCustom=false(같이 먹은 메뉴)면 그 버튼 없이 다른 이름으로 찾으라고 안내한다', async () => {
        await search('시나몬 와플', {
            allowCustom: false,
            label: '같이 먹은 메뉴 찾기'
        })
        expect(screen.getByLabelText('같이 먹은 메뉴 찾기')).toBeTruthy()
        expect(screen.getByText(MENU_SEARCH_NO_RESULT_COPY)).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: /그대로 기록하기/ })
        ).toBeNull()
    })
})
