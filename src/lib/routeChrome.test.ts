import { describe, expect, it } from 'vitest'
import { hidesBottomNav, hidesHeader } from './routeChrome'

describe('경로표로 머리줄·하단 탭 정하기(PF-01)', () => {
    it('가입·조율방·내 밥그릇·밥약은 첫 그림부터 머리줄이 없다', () => {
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

    it('머리줄을 쓰는 화면은 그대로 둔다', () => {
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

    it('하단 탭은 탭 화면에서만 보이고 글쓰기·상세·설정 아래 화면에서는 숨긴다', () => {
        for (const p of ['/', '/matching', '/meeting', '/profile', '/settings'])
            expect(hidesBottomNav(p), p).toBe(false)
        for (const p of [
            '/login',
            '/upload',
            '/post/1',
            '/post/1/edit',
            '/noti',
            '/settings/inquiries/new',
            '/settings/inquiries/7',
            '/invitation/waiting/2'
        ])
            expect(hidesBottomNav(p), p).toBe(true)
    })
})
