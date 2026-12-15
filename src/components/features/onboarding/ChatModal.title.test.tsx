import { describe, expect, it, vi } from 'vitest'

vi.mock('@/contexts/SocketContext', () => ({ useSocket: () => ({}) }))

import { chatTitle } from './ChatModal'

// 1:1 초대 방도 '그룹 채팅'으로 보였다(C-QA6)
describe('chatTitle', () => {
    it('둘이면 채팅, 셋 이상이면 그룹 채팅과 인원', () => {
        expect(chatTitle(2)).toBe('채팅')
        expect(chatTitle(0)).toBe('채팅')
        expect(chatTitle(3)).toBe('그룹 채팅 3명')
        expect(chatTitle(11)).toBe('그룹 채팅 11명')
    })
})
