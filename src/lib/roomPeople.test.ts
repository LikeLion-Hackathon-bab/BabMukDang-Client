import { describe, expect, it } from 'vitest'
import { displayName, findPerson, initialColor } from './roomPeople'

const people = [
    { userId: '1', username: '떵이', userProfileImageURL: 'https://x/1.jpg' },
    { userId: 2, username: '똥휘', userProfileImageURL: '' }
]

describe('조율방 참여자 이름', () => {
    it('숫자·문자열 id 를 같게 본다', () => {
        expect(findPerson(people, 1)?.username).toBe('떵이')
        expect(findPerson(people, '2')?.username).toBe('똥휘')
    })
    it('명단 닉네임이 메시지 이름보다 먼저다', () => {
        expect(displayName(people, '1', '정수현')).toBe('떵이')
    })
    it('명단에 없으면 메시지 이름, 그것도 없으면 알 수 없음', () => {
        expect(displayName(people, '9', '손님')).toBe('손님')
        expect(displayName(people, '9', '  ')).toBe('알 수 없음')
    })
    it('같은 사람은 늘 같은 바탕색', () => {
        expect(initialColor('7')).toBe(initialColor(7))
    })
})
