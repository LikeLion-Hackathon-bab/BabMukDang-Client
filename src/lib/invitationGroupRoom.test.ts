import { describe, expect, it } from 'vitest'
import { enterRoomPath, groupIdOfRoom } from '@/apis/invitation'

// 그룹 초대 대기실 방 id 와 입장 주소(TimeToEat #399)
describe('group invitation room ids', () => {
    it('g+숫자만 그룹 방으로 본다', () => {
        expect(groupIdOfRoom('g12')).toBe(12)
        expect(groupIdOfRoom('12')).toBeNull()
        expect(groupIdOfRoom('g')).toBeNull()
        expect(groupIdOfRoom('xg1')).toBeNull()
        expect(groupIdOfRoom(undefined)).toBeNull()
    })

    it('방 종류에 맞는 입장 주소', () => {
        expect(enterRoomPath('announcement', 7)).toBe('meetings/rooms/7/enter')
        expect(enterRoomPath('invitation', 7)).toBe('invitations/7/enter')
        expect(enterRoomPath('invitation', 'g3')).toBe(
            'invitations/groups/3/enter'
        )
    })
})
