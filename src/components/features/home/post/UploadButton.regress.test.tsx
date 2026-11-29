// F11·D33 회귀: + 메뉴의 "사진 찍기"는 capture="environment" 입력으로 카메라를 열고
// 게시 요청 method 를 CAMERA 로, "사진 보관함"은 ALBUM 으로 보낸다(예전에는 항상 ALBUM).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const navigate = vi.fn()
vi.mock('react-router-dom', async orig => ({
    ...(await orig<typeof import('react-router-dom')>()),
    useNavigate: () => navigate
}))
vi.mock('@/assets/icons', () => ({ AlbumIcon: () => <svg /> }))
vi.mock('@/apis/upload', () => ({ checkPickedFile: () => {} }))
vi.mock('@/store', async () => ({
    useArticleStore: (await import('@/store/articleStore')).useArticleStore
}))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: () => null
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
    beforeEach(() => useArticleStore.setState({ method: 'ALBUM', image: null }))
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

    it('사진 찍기로 고르면 게시 요청 method 가 CAMERA', () => {
        draw()
        fireEvent.change(screen.getByTestId('upload-camera-input'), {
            target: { files: [photo()] }
        })
        expect(useArticleStore.getState().method).toBe('CAMERA')
        expect(useArticleStore.getState().buildRequest!('cdn').method).toBe(
            'CAMERA'
        )
        expect(navigate).toHaveBeenCalledWith('/upload')
    })

    it('사진 보관함으로 고르면 CAMERA 였어도 ALBUM 으로 돌아간다', () => {
        useArticleStore.setState({ method: 'CAMERA' })
        draw()
        fireEvent.change(screen.getByTestId('upload-album-input'), {
            target: { files: [photo()] }
        })
        expect(useArticleStore.getState().buildRequest!('cdn').method).toBe(
            'ALBUM'
        )
    })
})
