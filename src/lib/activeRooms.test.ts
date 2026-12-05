import { describe, expect, it } from 'vitest'
import { activeRoomBarText, activeRoomsOf } from './activeRooms'

describe('진행 중인 대기실(B-04)', () => {
    it('초대·그룹 초대·공고 순서로 모으고 그룹 방은 g 를 붙인다', () => {
        expect(
            activeRoomsOf([3], [7], [{ id: 11, location: '성수동' }])
        ).toEqual([
            { kind: 'invitation', id: 3 },
            { kind: 'invitation', id: 'g7' },
            { kind: 'announcement', id: 11, location: '성수동' }
        ])
        expect(activeRoomsOf(undefined, undefined, undefined)).toEqual([])
    })

    it('띠 문구는 없으면 비우고 하나면 동네, 여럿이면 개수를 보인다', () => {
        expect(activeRoomBarText([])).toBeNull()
        expect(
            activeRoomBarText([
                { kind: 'announcement', id: 1, location: '성수동' }
            ])
        ).toBe('성수동 약속 정하는 중')
        expect(activeRoomBarText([{ kind: 'invitation', id: 2 }])).toBe(
            '대기실에서 약속 정하는 중'
        )
        expect(
            activeRoomBarText([
                { kind: 'invitation', id: 2 },
                { kind: 'invitation', id: 'g3' }
            ])
        ).toBe('대기실 2곳에서 약속 정하는 중')
    })
})
