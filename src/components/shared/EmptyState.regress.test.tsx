import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 시험 설정에는 svgr 이 없어 그림 컴포넌트를 표시만 남긴 svg 로 바꾼다
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [
            key,
            () => <svg data-testid="empty-illustration" />
        ])
    )
})

import { EmptyState } from './EmptyState'

afterEach(cleanup)

// C-UI1: 빈 상태 한 모양. 화면 전체(page)와 화면 안 한 칸(inline) 두 크기만 둔다
describe('EmptyState', () => {
    it('page: 그림·제목·설명·진회색 버튼, 알림 범위는 글자만', () => {
        render(
            <MemoryRouter>
                <EmptyState
                    title="차단한 회원이 없어요."
                    description="회원 프로필에서 차단할 수 있어요."
                    action={{ label: '친구 찾기', to: '/members/search' }}
                />
            </MemoryRouter>
        )
        expect(screen.getByTestId('empty-illustration')).toBeTruthy()
        expect(screen.getByRole('status').textContent).toBe(
            '차단한 회원이 없어요.회원 프로필에서 차단할 수 있어요.'
        )
        const link = screen.getByRole('link', { name: '친구 찾기' })
        expect(link.className).toContain('bg-gray-7')
        expect(link.getAttribute('href')).toBe('/members/search')
    })

    it('inline: 그림 없이 글자만, 버튼은 연회색 작은 버튼', () => {
        const onClick = vi.fn()
        render(
            <EmptyState
                size="inline"
                role="alert"
                title="아직 받은 초대장이 없어요."
                action={{ label: '다시 보기', onClick }}
            />
        )
        expect(screen.queryByTestId('empty-illustration')).toBeNull()
        expect(screen.getByRole('alert').textContent).toBe(
            '아직 받은 초대장이 없어요.'
        )
        const button = screen.getByRole('button', { name: '다시 보기' })
        expect(button.className).toContain('bg-gray-2')
        expect(button.className).toContain('min-h-32')
        button.click()
        expect(onClick).toHaveBeenCalledOnce()
    })

    it('role=null: 화면에 다른 알림 칸이 있으면 글자만 보이고 알림 칸은 만들지 않는다', () => {
        render(
            <EmptyState
                size="inline"
                role={null}
                title="아직 요청한 적이 없어요."
            />
        )
        expect(screen.getByText('아직 요청한 적이 없어요.')).toBeTruthy()
        expect(screen.queryByRole('status')).toBeNull()
        expect(screen.queryByRole('alert')).toBeNull()
    })
})
