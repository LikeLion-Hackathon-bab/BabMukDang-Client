import { describe, expect, it } from 'vitest'
import { visibleBox } from './visualViewport'

describe('키보드가 가린 뒤 보이는 영역(AX-05)', () => {
    it('키보드가 없으면 null', () => {
        expect(visibleBox(852, { height: 852, offsetTop: 0 })).toBeNull()
        expect(visibleBox(852, null)).toBeNull()
    })
    it('Android(resizes-visual): 아래가 가려지면 보이는 높이를 준다', () => {
        expect(visibleBox(852, { height: 516, offsetTop: 0 })).toEqual({
            top: 0,
            height: 516
        })
    })
    it('iOS: 브라우저가 화면을 밀어 올린 만큼 위치도 준다', () => {
        expect(visibleBox(852, { height: 516, offsetTop: 200 })).toEqual({
            top: 200,
            height: 516
        })
    })
    it('확대 중이면 건드리지 않는다', () => {
        expect(
            visibleBox(852, { height: 400, offsetTop: 100, scale: 2 })
        ).toBeNull()
    })
})
