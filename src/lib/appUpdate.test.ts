import { describe, expect, it } from 'vitest'
import { shouldReloadNow, shouldReloadOnNavigate } from './appUpdate'

describe('새 버전 반영(C-SWUP1)', () => {
    it('새 버전이 없으면 화면을 옮겨도 새로 불러오지 않는다', () => {
        expect(shouldReloadOnNavigate(false, '/post/3', '/')).toBe(false)
    })

    it('새 버전이 있으면 아래 탭 첫 화면으로 옮길 때 새로 불러온다', () => {
        for (const to of ['/', '/meeting', '/matching', '/noti', '/profile'])
            expect(shouldReloadOnNavigate(true, '/post/3', to)).toBe(true)
    })

    it('조율방·글쓰기·게시물 화면으로 옮길 때는 새로 불러오지 않는다', () => {
        for (const to of [
            '/announcement/menu/12',
            '/invitation/waiting/5',
            '/upload',
            '/post/3',
            '/post/3/edit'
        ])
            expect(shouldReloadOnNavigate(true, '/', to)).toBe(false)
    })

    it('같은 화면이면 새로 불러오지 않는다', () => {
        expect(shouldReloadOnNavigate(true, '/', '/')).toBe(false)
    })

    it('로그인 화면이면 바로 새로 불러오고 다른 화면은 안내만 한다', () => {
        expect(shouldReloadNow('/login')).toBe(true)
        expect(shouldReloadNow('/post/3')).toBe(false)
        expect(shouldReloadNow('/')).toBe(false)
    })

    it('다른 레이아웃에서 탭 화면으로 들어와도 새로 불러온다', () => {
        expect(
            shouldReloadOnNavigate(true, '/announcement/finish/3', '/meeting')
        ).toBe(true)
        expect(shouldReloadOnNavigate(true, null, '/meeting')).toBe(true)
    })

    it('화면을 옮기며 띄운 안내가 있으면 다음 이동으로 미룬다', () => {
        expect(shouldReloadOnNavigate(true, '/friend-profile', '/', true)).toBe(
            false
        )
    })
})
