import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PhotoImg } from './PhotoImg'

// 사진을 못 불러오면 깨진 아이콘 대신 자리 표시(C-QA7)
describe('PhotoImg', () => {
    afterEach(cleanup)

    it('실패하면 같은 이름의 자리 표시로 바꾸고 onError 도 부른다', () => {
        const onError = vi.fn()
        const { rerender } = render(
            <PhotoImg
                src="https://cdn.test/a.jpg"
                alt="밥 인증 사진"
                onError={onError}
            />
        )
        fireEvent.error(screen.getByRole('img', { name: '밥 인증 사진' }))
        expect(onError).toHaveBeenCalledTimes(1)
        const box = screen.getByRole('img', { name: '밥 인증 사진' })
        expect(box.tagName).toBe('SPAN')
        expect(box.textContent).toContain('사진을 불러오지 못했어요')
        // 다른 사진 주소면 다시 그린다
        rerender(
            <PhotoImg
                src="https://cdn.test/b.jpg"
                alt="밥 인증 사진"
            />
        )
        expect(screen.getByRole('img', { name: '밥 인증 사진' }).tagName).toBe(
            'IMG'
        )
    })
})
