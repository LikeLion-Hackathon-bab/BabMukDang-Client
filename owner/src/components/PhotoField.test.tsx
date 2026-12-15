import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'

vi.mock('@owner/lib/photo', () => ({
    uploadPhoto: vi.fn(),
    photoErrorMessage: () => '사진을 올리지 못했어요.'
}))

import { PhotoField } from './PhotoField'

// 사업자등록증은 공개 주소 없이 비공개 키를 값으로 넘기고, 미리보기는 기기 안 사진으로만 보인다(C-QA9)
describe('PhotoField 비공개 서류', () => {
    afterEach(cleanup)

    it('값은 키, 미리보기는 기기 안 사진 주소', async () => {
        const got: (string | null)[] = []
        const upload = vi.fn(async () => ({
            value: 'owner-docs/42/2026-12-16/a.jpg',
            preview: 'blob:local-preview'
        }))
        const Host = () => {
            const [v, setV] = useState<string | null>(null)
            return (
                <PhotoField
                    label="사업자등록증 사진"
                    required
                    value={v}
                    onChange={x => {
                        got.push(x)
                        setV(x)
                    }}
                    upload={upload}
                />
            )
        }
        const { container } = render(<Host />)
        const input = container.querySelector(
            'input[type=file]'
        ) as HTMLInputElement
        await act(async () => {
            fireEvent.change(input, {
                target: {
                    files: [new File(['x'], 'c.jpg', { type: 'image/jpeg' })]
                }
            })
        })
        expect(got).toEqual(['owner-docs/42/2026-12-16/a.jpg'])
        const img = screen.getByAltText(
            '사업자등록증 사진 미리보기'
        ) as HTMLImageElement
        expect(img.getAttribute('src')).toBe('blob:local-preview')
    })
})
