// A-06: 가입 완료 화면에 친구 추가 말고는 홈으로 가는 길이 없었다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'

import { FinishRegisterPage } from './FinishRegisterPage'

// svg 그림은 시험에 필요 없다(jsdom 은 ?react 를 읽지 못한다)
vi.mock('@/assets/graphics', () => ({ CongratsGraphic: () => null }))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

afterEach(cleanup)

// 가입 마지막 화면에서 완료 화면으로 온 상태(기록: /allergic-menu → /finish-register)
function Start() {
    const navigate = useNavigate()
    return (
        <button
            type="button"
            onClick={() => navigate('/finish-register')}>
            저장
        </button>
    )
}

function Back() {
    const navigate = useNavigate()
    return (
        <button
            type="button"
            onClick={() => navigate(-1)}>
            뒤로
        </button>
    )
}

const renderAt = () => {
    render(
        <MemoryRouter initialEntries={['/allergic-menu']}>
            <Routes>
                <Route
                    path="/allergic-menu"
                    element={<Start />}
                />
                <Route
                    path="/finish-register"
                    element={<FinishRegisterPage />}
                />
                <Route
                    path="/"
                    element={
                        <>
                            <p>홈 화면</p>
                            <Back />
                        </>
                    }
                />
                <Route
                    path="/matching"
                    element={<p>매칭 화면</p>}
                />
            </Routes>
        </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
}

describe('가입 완료 화면', () => {
    it('주 버튼(친구 추가)은 그대로 있고, 보조 버튼으로 홈에 먼저 갈 수 있다', () => {
        renderAt()
        expect(
            screen.getByRole('button', { name: '친구 추가하러 가기' })
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '먼저 둘러볼게요' }))
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })

    it('홈으로 갈 때 완료 화면 기록을 바꿔서 뒤로 가도 완료 화면이 다시 뜨지 않는다', () => {
        renderAt()
        fireEvent.click(screen.getByRole('button', { name: '먼저 둘러볼게요' }))
        fireEvent.click(screen.getByRole('button', { name: '뒤로' }))
        expect(screen.queryByText('맛있는 시간 보내세요!')).toBeNull()
        expect(screen.getByRole('button', { name: '저장' })).toBeTruthy()
    })
})
