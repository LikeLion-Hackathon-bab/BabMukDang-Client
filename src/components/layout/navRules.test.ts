import { describe, expect, it } from 'vitest'

import {
    hidesBottomNav,
    hidesHeader,
    isTaskScreen,
    sectionTabOf
} from './navRules'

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

    it('가입·조율방·내 밥그릇·밥약은 첫 그림부터 머리줄이 없다(PF-01)', () => {
        for (const p of [
            '/login',
            '/onboarding',
            '/onboarding/terms',
            '/finish-register',
            '/profile',
            '/meeting/',
            '/announcement/waiting/21',
            '/invitation/date',
            '/announcement/location-vote/3'
        ])
            expect(hidesHeader(p), p).toBe(true)
    })

    it('머리줄을 쓰는 화면은 그대로 둔다(PF-01)', () => {
        for (const p of [
            '/',
            '/matching',
            '/settings',
            '/settings/notices',
            '/post/1',
            '/recommend/menus',
            '/terms/SERVICE',
            '/announcement/unknown/1'
        ])
            expect(hidesHeader(p), p).toBe(false)
    })

    it('첫 그림 탭바: 보는 하위 화면은 두고, 입력·가입·조율방·알림·게시물은 숨긴다(PF-01)', () => {
        for (const p of [
            '/',
            '/matching',
            '/meeting',
            '/profile',
            '/settings',
            '/settings/notices',
            '/settings/version',
            '/settings/inquiries',
            '/settings/inquiries/7',
            '/coupon'
        ])
            expect(hidesBottomNav(p), p).toBe(false)
        for (const p of [
            '/login',
            '/upload',
            '/search-restaurant',
            '/post/1',
            '/post/1/edit',
            '/noti',
            '/profile-edit',
            '/settings/inquiries/new',
            '/settings/withdraw',
            '/merchant',
            '/invitation/waiting/2'
        ])
            expect(hidesBottomNav(p), p).toBe(true)
    })
})

describe('밥약 상세 머리(DS-27)', () => {
    it('/meeting 목록은 머리를 숨기고 ?detail 상세는 보인다', () => {
        expect(hidesHeader('/meeting')).toBe(true)
        expect(hidesHeader('/meeting', '?detail=ANNOUNCEMENT%3A3')).toBe(false)
        expect(hidesHeader('/meeting', '?filter=past')).toBe(true)
    })

    it('알림이 여는 ?type=…&id=… 도 상세라 처음부터 머리를 그린다(C-GP1)', () => {
        expect(hidesHeader('/meeting', '?type=ANNOUNCEMENT&id=1')).toBe(false)
        expect(hidesHeader('/meeting', '?type=ANNOUNCEMENT')).toBe(true)
    })
})
