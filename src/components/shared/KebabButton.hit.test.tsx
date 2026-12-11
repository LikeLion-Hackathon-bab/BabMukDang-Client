import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', () => ({ KebabIcon: () => null }))

import { KebabButton } from './KebabButton'

// 더보기 누르는 영역(투명 ::before 44px)의 자리(C-FU6). 그림은 그대로다
describe('KebabButton hitAlign', () => {
    afterEach(cleanup)

    it('기본은 아이콘 가운데에 둔다', () => {
        render(<KebabButton label="더보기" />)
        const cls = screen.getByRole('button', { name: '더보기' }).className
        expect(cls).toContain('before:size-44')
        expect(cls).toContain('before:left-1/2')
        expect(cls).not.toContain('before:-right-20')
    })

    it('end 는 오른쪽 여백으로 밀어 왼쪽 버튼을 덮지 않는다', () => {
        render(
            <KebabButton
                label="더보기"
                hitAlign="end"
            />
        )
        const cls = screen.getByRole('button', { name: '더보기' }).className
        expect(cls).toContain('before:size-44')
        expect(cls).toContain('before:-right-20')
        expect(cls).not.toContain('before:left-1/2')
    })
})
