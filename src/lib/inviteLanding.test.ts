import { describe, expect, it } from 'vitest'
import {
    inviteLandingCopy,
    isInviteLandingPath,
    normalizeInviteCode,
    opensWithoutLogin
} from './inviteLanding'

// A-08: 초대 링크를 연 사람이 맥락 없이 로그인 화면에 떨어졌다
describe('초대 링크 도착 화면 문구', () => {
    it('쓸 수 있는 코드면 초대한 사람과 가입·로그인 뒤 일을 알리고 코드를 보관한다', () => {
        const c = inviteLandingCopy({
            kind: 'found',
            inviterName: '김서윤',
            status: 'VALID'
        })
        expect(c.title).toBe('김서윤님이 밥먹댕에 초대했어요')
        expect(c.lines.join(' ')).toContain(
            '가입을 마칠 때 자동으로 친구가 돼요'
        )
        expect(c.lines.join(' ')).toContain('이미 회원이면')
        expect(c.keepCode).toBe(true)
    })

    it('이미 쓰였거나 지난 코드는 보관하지 않고 다음 할 일을 알린다', () => {
        for (const status of ['USED', 'EXPIRED'] as const) {
            const c = inviteLandingCopy({
                kind: 'found',
                inviterName: '김서윤',
                status
            })
            expect(c.title).toContain('김서윤님의 초대 링크')
            expect(c.lines.join(' ')).toContain('새 링크')
            expect(c.keepCode).toBe(false)
        }
    })

    it('없는 코드는 보관하지 않고, 확인 못 한 코드는 보관한다', () => {
        expect(inviteLandingCopy({ kind: 'notFound' }).keepCode).toBe(false)
        const unknown = inviteLandingCopy({ kind: 'unknown' })
        expect(unknown.title).toBe('친구가 밥먹댕에 초대했어요')
        expect(unknown.keepCode).toBe(true)
    })

    it('코드는 대문자 영숫자만 받는다', () => {
        expect(normalizeInviteCode(' abcd2345ef ')).toBe('ABCD2345EF')
        expect(normalizeInviteCode('a%b')).toBeNull()
        expect(normalizeInviteCode(null)).toBeNull()
    })

    it('도착 화면 경로', () => {
        expect(isInviteLandingPath('/invite')).toBe(true)
        expect(isInviteLandingPath('/invite/')).toBe(true)
        expect(isInviteLandingPath('/invitation')).toBe(false)
    })
})

// 로그인 전에 초대 링크를 열면 세션 복구 실패(refresh 401)가 로그인 화면으로 보내 도착 화면이 바로 사라졌다
describe('로그인 없이 여는 화면', () => {
    it('초대 도착 화면과 약관 보기는 로그인 화면으로 보내지 않는다', () => {
        expect(opensWithoutLogin('/suspended')).toBe(true) // 정지 안내(C-UX14)
        expect(opensWithoutLogin('/invite')).toBe(true)
        expect(opensWithoutLogin('/invite/')).toBe(true)
        expect(opensWithoutLogin('/terms/SERVICE')).toBe(true)
        expect(opensWithoutLogin('/')).toBe(false)
        expect(opensWithoutLogin('/profile')).toBe(false)
        expect(opensWithoutLogin('/invitation/waiting')).toBe(false)
    })
})
