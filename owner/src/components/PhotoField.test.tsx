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

// 화면 읽기 프로그램에 사진 칸이 한 번만, 칸 이름과 함께 읽힌다(C-QA12)
describe('PhotoField 이름', () => {
    afterEach(cleanup)

    it('누를 곳은 버튼 하나이고 이름에 칸 이름이 들어간다', () => {
        const { container } = render(
            <PhotoField
                label="사업자등록증 사진"
                hint="글자가 보이게 찍어 주세요."
                required
                value={null}
                onChange={() => {}}
            />
        )
        // 파일 입력은 보조기기에서 숨긴다. 이름이 붙은 다른 입력이 없다
        const input = container.querySelector(
            'input[type=file]'
        ) as HTMLInputElement
        expect(input.getAttribute('aria-hidden')).toBe('true')
        expect(container.querySelector('label')).toBeNull()
        // 칸 이름으로 찾으면 버튼 하나만 나온다
        expect(
            screen.getAllByLabelText('사업자등록증 사진').map(e => e.tagName)
        ).toEqual(['BUTTON'])

        const buttons = screen.getAllByRole('button')
        expect(buttons).toHaveLength(1)
        expect(
            screen.getByRole('button', {
                name: '사업자등록증 사진 사진 고르기'
            })
        ).toBeTruthy()
        expect(
            screen
                .getByRole('button', { name: /사진 고르기/ })
                .getAttribute('aria-describedby')
        ).toBeTruthy()
        expect(
            screen.getByRole('button', {
                description: '글자가 보이게 찍어 주세요.'
            })
        ).toBeTruthy()
    })

    it('선택 칸의 사진 빼기 버튼도 어느 칸인지 읽힌다', () => {
        render(
            <PhotoField
                label="사진"
                value="https://cdn.example/a.jpg"
                onChange={() => {}}
            />
        )
        expect(
            screen.getByRole('button', { name: '사진 (선택) 사진 바꾸기' })
        ).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '사진 (선택) 사진 빼기' })
        ).toBeTruthy()
    })

    it('올리기에 실패하면 오류가 버튼 설명에 들어간다', async () => {
        const upload = vi.fn(async () => {
            throw new Error('x')
        })
        const { container } = render(
            <PhotoField
                label="사진"
                value={null}
                onChange={() => {}}
                upload={upload}
            />
        )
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
        expect(
            screen.getByRole('button', {
                description: '사진을 올리지 못했어요.'
            })
        ).toBeTruthy()
    })

    it('화면이 넘긴 오류도 버튼 설명에 들어간다', () => {
        render(
            <PhotoField
                label="사업자등록증 사진"
                required
                value={null}
                onChange={() => {}}
                error="사업자등록증 사진을 올려 주세요."
            />
        )
        expect(
            screen.getByRole('button', {
                name: '사업자등록증 사진 사진 고르기',
                description: '사업자등록증 사진을 올려 주세요.'
            })
        ).toBeTruthy()
    })
})
