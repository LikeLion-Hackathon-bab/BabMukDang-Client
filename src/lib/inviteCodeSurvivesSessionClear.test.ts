// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { useAuthStore } from '@/store/authStore'

// 초대 링크 → 로그인 → 가입 흐름은 카카오 로그인 직전에 세션을 비운다.
// 그때 받아 둔 초대 코드가 지워지면 가입 마지막 화면에서 등록하지 못한다.
describe('세션 비우기와 초대 코드', () => {
    it('세션만 비우는 logout()은 받아 둔 초대 코드를 남긴다', () => {
        localStorage.setItem('pendingReferralCode', 'ABC123')
        useAuthStore.getState().logout()
        expect(localStorage.getItem('pendingReferralCode')).toBe('ABC123')
        localStorage.clear()
    })
})
