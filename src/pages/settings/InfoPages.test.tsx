import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() })
}))
vi.mock('./useLogoutAccount', () => ({
    useLogoutAccount: () => ({ mutate: vi.fn(), isPending: false })
}))
// jsdom 에는 popover(:popover-open)가 없다. 설정 화면의 확인 창은 이 시험에서 열지 않는다
vi.mock('@/components', async importOriginal => ({
    ...(await importOriginal<typeof import('@/components')>()),
    BaseModal: () => null
}))
vi.mock('./useLogoutAllDevices', async importOriginal => ({
    ...(await importOriginal<typeof import('./useLogoutAllDevices')>()),
    useLogoutAllDevices: () => ({
        mutate: vi.fn(),
        reset: vi.fn(),
        isPending: false,
        isError: false,
        error: null
    })
}))
// 관리자 메뉴는 /admin/me 결과로 정한다. 이 시험은 관리자가 아닌 회원 화면
vi.mock('@/query/adminQuery', () => ({
    useAdminMe: () => ({ isSuccess: false })
}))

import { NOTICES } from '@/constants/notices'
import { appVersionLabel } from '@/lib/appVersion'
import { SETTINGS_MENU, SETTINGS_SECTIONS } from './menu'
import { NoticesPage } from './NoticesPage'
import { SettingsPage } from './SettingsPage'
import { VersionPage } from './VersionPage'

afterEach(cleanup)

describe('설정 메뉴에 고객 지원 항목(C-SUP1)', () => {
    it('칸은 그대로 두고 항목만 더한다', () => {
        expect(SETTINGS_SECTIONS).toEqual([
            '알림',
            '개인정보·보안',
            '서비스 정보',
            '관리자',
            '계정'
        ])
        const at = (key: string) => SETTINGS_MENU.find(i => i.key === key)
        expect(at('notices')).toMatchObject({
            section: '서비스 정보',
            to: '/settings/notices'
        })
        expect(at('version')?.to).toBe('/settings/version')
        expect(at('inquiry-new')?.to).toBe('/settings/inquiries/new')
        expect(at('inquiries')?.to).toBe('/settings/inquiries')
        expect(at('data-export')).toMatchObject({
            section: '개인정보·보안',
            to: '/settings/data-export'
        })
        expect(new Set(SETTINGS_MENU.map(i => i.key)).size).toBe(
            SETTINGS_MENU.length
        )
    })

    it('설정 화면에서 칸별 링크로 보인다', () => {
        render(
            <MemoryRouter>
                <SettingsPage />
            </MemoryRouter>
        )
        const privacy = screen.getByRole('region', { name: '개인정보·보안' })
        expect(
            privacy.querySelector('a[href="/settings/data-export"]')
        ).toBeTruthy()
        const info = screen.getByRole('region', { name: '서비스 정보' })
        for (const name of [
            '공지사항',
            '문의하기',
            '내 문의 내역',
            '버전 정보'
        ])
            expect(info.textContent).toContain(name)
    })
})

describe('공지사항', () => {
    it('제목·날짜를 보이고 누르면 본문을 펼친다', () => {
        render(<NoticesPage />)
        const button = screen.getByRole('button', { name: /밥먹댕을 소개해요/ })
        expect(button.textContent).toContain('2026년 11월 29일')
        expect(button.getAttribute('aria-expanded')).toBe('false')
        const body = document.getElementById(
            button.getAttribute('aria-controls')!
        )!
        expect(body.hidden).toBe(true)
        fireEvent.click(button)
        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(body.hidden).toBe(false)
        expect(body.textContent).toContain('친구와 즉흥적으로 밥 약속')
    })

    it('서비스 소개 공지가 있고, 날짜 형식이 맞고, 최신이 위에 있다', () => {
        expect(NOTICES.some(n => n.title.includes('소개'))).toBe(true)
        for (const n of NOTICES) expect(n.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        const dates = NOTICES.map(n => n.date)
        expect(dates).toEqual([...dates].sort().reverse())
        expect(new Set(NOTICES.map(n => n.id)).size).toBe(NOTICES.length)
    })
})

describe('버전 정보', () => {
    it('앱 버전과 빌드 커밋을 보인다', () => {
        render(
            <VersionPage
                version="1.0.0"
                commit="abc1234"
            />
        )
        expect(screen.getByText('1.0.0')).toBeTruthy()
        expect(screen.getByText('abc1234')).toBeTruthy()
    })

    it('커밋이 없으면 빌드 줄을 빼고, 버전이 없으면 알 수 없음', () => {
        render(
            <VersionPage
                version=""
                commit=""
            />
        )
        expect(screen.getByText('알 수 없음')).toBeTruthy()
        expect(screen.queryByText('빌드')).toBeNull()
    })

    it('문의에 보낼 버전은 커밋을 붙이고 32자를 넘지 않는다', () => {
        expect(appVersionLabel('1.0.0', 'abc1234')).toBe('1.0.0 (abc1234)')
        expect(appVersionLabel('1.0.0', '')).toBe('1.0.0')
        expect(appVersionLabel('', 'abc')).toBe('')
        expect(appVersionLabel('9'.repeat(40), '').length).toBe(32)
    })
})
