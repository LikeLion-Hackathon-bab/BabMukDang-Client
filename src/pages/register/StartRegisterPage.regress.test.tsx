// V-08: 탈퇴하고 나온 로그인 화면에 인사가 경고(alert)로 뜨고, 아래에 가입 안내('좋아하는 메뉴를 고르면…')가 함께 보여 어색했다.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { StartRegisterPage } from './StartRegisterPage'

vi.mock('../../../public/app_logo.svg?react', () => ({ default: () => null }))
vi.mock('@/assets/images/SplashImg.webp', () => ({ default: 'splash.webp' }))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

afterEach(cleanup)

const renderWith = (state: Record<string, unknown> | null) =>
    render(
        <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
            <Routes>
                <Route
                    path="/login"
                    element={<StartRegisterPage />}
                />
            </Routes>
        </MemoryRouter>
    )

describe('로그인 화면 안내', () => {
    it('탈퇴 뒤에는 인사를 알림 상자로 읽고, 다시 가입하는 법을 알린다', () => {
        renderWith({
            notice: '탈퇴했어요. 그동안 밥먹댕을 써 주셔서 고마워요.',
            withdrawn: true
        })
        expect(screen.getByRole('status').textContent).toContain('탈퇴했어요')
        expect(screen.queryByRole('alert')).toBeNull()
        expect(
            screen.getByText(
                '같은 카카오 계정으로 다시 시작하면 새 계정으로 가입돼요.'
            )
        ).toBeTruthy()
        expect(screen.queryByText(/좋아하는 메뉴를 고르면/)).toBeNull()
    })

    it('연결 문제 안내는 그대로 경고로 보이고 가입 안내도 그대로다', () => {
        renderWith({ notice: '서버에 연결하지 못했어요.' })
        expect(screen.getByRole('alert').textContent).toBe(
            '서버에 연결하지 못했어요.'
        )
        expect(
            screen.getByText('좋아하는 메뉴를 고르면 바로 시작할 수 있어요.')
        ).toBeTruthy()
    })
})
