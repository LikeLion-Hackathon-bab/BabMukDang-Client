import { describe, expect, it } from 'vitest'

import { isTaskScreen, sectionTabOf } from './navRules'

describe('탭바 규칙(DF2-3)', () => {
    it('입력·전송 화면은 숨긴다', () => {
        for (const p of [
            '/upload',
            '/post/12/edit',
            '/profile-edit',
            '/send-invitation/7',
            '/send-group-invitation',
            '/settings/inquiries/new',
            '/settings/withdraw',
            '/settings/data-export/',
            '/merchant'
        ])
            expect(isTaskScreen(p), p).toBe(true)
    })

    it('보는 화면은 숨기지 않는다', () => {
        for (const p of [
            '/',
            '/post/12',
            '/settings',
            '/settings/notices',
            '/settings/version',
            '/settings/inquiries',
            '/settings/inquiries/3',
            '/terms/service',
            '/read-invitation/5'
        ])
            expect(isTaskScreen(p), p).toBe(false)
    })

    it('하위 화면은 속한 탭을 켠다', () => {
        expect(sectionTabOf('/settings/notices')).toBe('/profile')
        expect(sectionTabOf('/challenge')).toBe('/profile')
        expect(sectionTabOf('/credits/menu-photos')).toBe('/profile')
        expect(sectionTabOf('/coupon')).toBe('/profile')
        expect(sectionTabOf('/recommend/history')).toBe('/')
        expect(sectionTabOf('/post/3')).toBe('/')
        expect(sectionTabOf('/read-invitation/5')).toBe('/matching')
    })

    it('탭 첫 화면이나 모르는 경로는 null', () => {
        expect(sectionTabOf('/')).toBeNull()
        expect(sectionTabOf('/profile')).toBeNull()
        expect(sectionTabOf('/settingsx')).toBeNull()
        expect(sectionTabOf('/noti')).toBeNull()
    })
})
