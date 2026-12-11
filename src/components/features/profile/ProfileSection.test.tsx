import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [
            key,
            (props: Record<string, unknown>) => <svg {...props} />
        ])
    )
})
vi.mock('@/components/shared/ModalTrigger', () => ({
    ModalTrigger: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    )
}))
vi.mock('@/components/shared/GoodBadChip', () => ({ GoodBadChip: () => null }))

import { ProfileSection } from './ProfileSection'

const renderSection = (profileImgUrl: string | null) =>
    render(
        <MemoryRouter>
            <ProfileSection
                profileImgUrl={profileImgUrl}
                name="이소율"
                description=""
                likes={[]}
                dislikes={[]}
                allergies={[]}
                isFriend={false}
            />
        </MemoryRouter>
    )

describe('내 밥그릇 프로필 사진', () => {
    afterEach(cleanup)

    it('사진이 없으면 깨진 이미지 대신 기본 아바타', () => {
        renderSection(null)
        // 기본 아바타도 <img> 로 그린다(C-UI3). 이름으로 기본 그림인지 본다
        expect(screen.getByRole('img', { name: '이소율 프로필 사진 없음' }))
        expect(
            screen.queryByRole('img', { name: '이소율 프로필 사진' })
        ).toBeNull()
    })

    it('사진 주소가 깨지면 기본 아바타로 바꾼다', () => {
        const { container } = renderSection('https://cdn.qa.test/broken.png')
        fireEvent.error(container.querySelector('img')!)
        expect(container.querySelector('img[src*="broken"]')).toBeNull()
        expect(screen.getByRole('img', { name: '이소율 프로필 사진 없음' }))
    })

    it('사진이 있으면 그대로 보인다', () => {
        renderSection('https://cdn.qa.test/me.png')
        expect(
            screen.getByRole('img', { name: '이소율 프로필 사진' })
        ).toBeTruthy()
    })
})

// C-UX11: 고른 메뉴가 없으면 '좋아해요!'·'못 먹어요!' 이름표만 남지 않게 '아직 없어요'를 보인다
describe('좋아해요·못 먹어요 빈 줄', () => {
    afterEach(cleanup)

    it('둘 다 비었으면 줄마다 아직 없어요', () => {
        renderSection(null)
        expect(screen.getAllByText('아직 없어요')).toHaveLength(2)
    })
})
