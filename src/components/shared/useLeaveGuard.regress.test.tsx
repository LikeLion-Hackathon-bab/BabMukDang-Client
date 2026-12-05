import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import {
    createMemoryRouter,
    Link,
    RouterProvider,
    useNavigate
} from 'react-router-dom'

import { useLeaveGuard } from './useLeaveGuard'

function Form() {
    const [text, setText] = useState('')
    const navigate = useNavigate()
    const guard = useLeaveGuard(text !== '', { allowTo: ['/next'] })
    return (
        <div>
            {guard.dialog}
            <input
                aria-label="글"
                value={text}
                onChange={e => setText(e.target.value)}
            />
            <Link to="/home">홈</Link>
            <Link to="/next">다음</Link>
            <Link to="/form?tab=2">같은 화면</Link>
            <button
                type="button"
                onClick={() => {
                    guard.release()
                    navigate('/home')
                }}>
                저장
            </button>
        </div>
    )
}

function setup() {
    const router = createMemoryRouter(
        [
            { path: '/form', element: <Form /> },
            { path: '/home', element: <p>홈 화면</p> },
            { path: '/next', element: <p>다음 화면</p> }
        ],
        { initialEntries: ['/home', '/form'], initialIndex: 1 }
    )
    render(<RouterProvider router={router} />)
    return router
}

const type = () =>
    fireEvent.change(screen.getByLabelText('글'), { target: { value: '밥' } })

afterEach(cleanup)

describe('작성 중 나가기 확인(DS-16)', () => {
    it('아무것도 안 썼으면 묻지 않고 나간다', () => {
        setup()
        fireEvent.click(screen.getByText('홈'))
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })

    it('썼으면 묻고, 계속 쓰기면 남는다', () => {
        const router = setup()
        type()
        fireEvent.click(screen.getByText('홈'))
        expect(
            screen.getByText('작성 중인 내용이 사라져요. 나갈까요?')
        ).toBeTruthy()
        fireEvent.click(screen.getByText('계속 쓰기'))
        expect(router.state.location.pathname).toBe('/form')
        expect((screen.getByLabelText('글') as HTMLInputElement).value).toBe(
            '밥'
        )
    })

    it('나가기를 누르면 나간다', () => {
        setup()
        type()
        fireEvent.click(screen.getByText('홈'))
        fireEvent.click(screen.getByText('나가기'))
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })

    it('뒤로 가기(기록 이동)도 묻는다', async () => {
        const router = setup()
        type()
        await act(() => router.navigate(-1))
        expect(
            screen.getByText('작성 중인 내용이 사라져요. 나갈까요?')
        ).toBeTruthy()
        expect(router.state.location.pathname).toBe('/form')
    })

    it('다음 단계·같은 화면 검색값·저장 뒤 이동은 묻지 않는다', () => {
        const router = setup()
        type()
        fireEvent.click(screen.getByText('같은 화면'))
        expect(router.state.location.search).toBe('?tab=2')
        fireEvent.click(screen.getByText('다음'))
        expect(screen.getByText('다음 화면')).toBeTruthy()
    })

    it('저장한 뒤에는 묻지 않는다', () => {
        setup()
        type()
        fireEvent.click(screen.getByText('저장'))
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })
})
