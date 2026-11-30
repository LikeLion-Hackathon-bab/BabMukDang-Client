// F11·D33 회귀: + 메뉴의 "사진 찍기"는 capture="environment" 입력으로 카메라를 열고
// 게시 요청 method 를 CAMERA 로, "사진 보관함"은 ALBUM 으로 보낸다(예전에는 항상 ALBUM).
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const navigate = vi.fn()
vi.mock('react-router-dom', async orig => ({
    ...(await orig<typeof import('react-router-dom')>()),
    useNavigate: () => navigate
}))
vi.mock('@/assets/icons', () => ({ AlbumIcon: () => <svg /> }))
// MB-04: 이 브라우저가 못 여는 HEIC는 고르는 순간 막는다. 시험에서는 열 수 있는지를 바꿔 가며 본다.
const readable = vi.hoisted(() => ({
    ok: true,
    message: '이 브라우저에서는 HEIC 사진을 열 수 없어요.'
}))
vi.mock('@/apis/upload', () => ({
    checkPickedFile: () => {},
    checkPickedImageReadable: async () => {
        if (!readable.ok) throw new Error(readable.message)
    }
}))
vi.mock('@/store', async () => ({
    useArticleStore: (await import('@/store/articleStore')).useArticleStore
}))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: ({ message }: { message: string | null }) =>
        message ? <p role="status">{message}</p> : null
}))

import { useArticleStore } from '@/store/articleStore'
import { UploadButton } from './UploadButton'

const draw = () =>
    render(
        <MemoryRouter>
            <UploadButton />
        </MemoryRouter>
    )
const photo = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })

describe('UploadButton 사진 찍기/보관함', () => {
    beforeEach(() => {
        readable.ok = true
        readable.message = '이 브라우저에서는 HEIC 사진을 열 수 없어요.'
        useArticleStore.setState({ method: 'ALBUM', image: null })
    })
    afterEach(() => {
        cleanup()
        navigate.mockReset()
    })

    it('+ 를 누르면 사진 보관함·사진 찍기 메뉴가 열린다', () => {
        draw()
        expect(screen.queryByRole('menu')).toBeNull()
        fireEvent.click(
            screen.getByRole('button', { name: '음식 사진 올리기' })
        )
        const items = screen.getAllByRole('menuitem').map(el => el.textContent)
        expect(items).toEqual(['사진 보관함', '사진 찍기'])
    })

    it('사진 찍기 입력은 뒤 카메라를 연다', () => {
        draw()
        const camera = screen.getByTestId('upload-camera-input')
        expect(camera.getAttribute('capture')).toBe('environment')
        expect(camera.getAttribute('accept')).toBe('image/*')
        expect(
            screen.getByTestId('upload-album-input').hasAttribute('capture')
        ).toBe(false)
    })

    it('사진 찍기로 고르면 게시 요청 method 가 CAMERA', async () => {
        draw()
        fireEvent.change(screen.getByTestId('upload-camera-input'), {
            target: { files: [photo()] }
        })
        await waitFor(() => expect(navigate).toHaveBeenCalled())
        expect(useArticleStore.getState().method).toBe('CAMERA')
        expect(useArticleStore.getState().buildRequest!('cdn').method).toBe(
            'CAMERA'
        )
        expect(navigate).toHaveBeenCalledWith('/upload')
    })

    it('사진 보관함으로 고르면 CAMERA 였어도 ALBUM 으로 돌아간다', async () => {
        useArticleStore.setState({ method: 'CAMERA' })
        draw()
        fireEvent.change(screen.getByTestId('upload-album-input'), {
            target: { files: [photo()] }
        })
        await waitFor(() => expect(navigate).toHaveBeenCalled())
        expect(useArticleStore.getState().buildRequest!('cdn').method).toBe(
            'ALBUM'
        )
    })

    it('열 수 없는 HEIC를 고르면 안내하고 사진 올리기 화면으로 가지 않는다(MB-04)', async () => {
        readable.ok = false
        draw()
        fireEvent.change(screen.getByTestId('upload-album-input'), {
            target: {
                files: [new File(['x'], 'a.heic', { type: 'image/heif' })]
            }
        })
        expect(
            await screen.findByText(
                '이 브라우저에서는 HEIC 사진을 열 수 없어요.'
            )
        ).toBeTruthy()
        expect(navigate).not.toHaveBeenCalled()
        expect(useArticleStore.getState().image).toBeNull()
    })

    // BUG-G2a-04: 이름만 .jpg 인 다른 파일도 고르는 순간 막는다
    it('열 수 없는 .jpg 를 고르면 안내하고 사진 올리기 화면으로 가지 않는다', async () => {
        readable.ok = false
        readable.message = '사진 파일을 열 수 없어요. 다른 사진을 골라 주세요.'
        draw()
        fireEvent.change(screen.getByTestId('upload-album-input'), {
            target: {
                files: [
                    new File(['not an image'], 'memo.jpg', {
                        type: 'image/jpeg'
                    })
                ]
            }
        })
        expect(
            await screen.findByText(
                '사진 파일을 열 수 없어요. 다른 사진을 골라 주세요.'
            )
        ).toBeTruthy()
        expect(navigate).not.toHaveBeenCalled()
        expect(useArticleStore.getState().image).toBeNull()
    })
})

describe('UploadButton 과 토스트 자리', () => {
    it('버튼이 있는 동안 토스트를 버튼 위로 올리고, 사라지면 되돌린다', () => {
        const view = draw()
        expect(
            document.documentElement.style.getPropertyValue('--toast-bottom')
        ).toBe('182px')
        view.unmount()
        expect(
            document.documentElement.style.getPropertyValue('--toast-bottom')
        ).toBe('')
    })
})
