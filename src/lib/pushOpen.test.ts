import { describe, expect, it } from 'vitest'
import {
    PUSH_OPEN_MESSAGE,
    pickAppWindow,
    planPushClick,
    pushOpenWindowPath,
    pushTargetPath,
    readPushOpenMessage,
    toInternalPath
} from './pushOpen'

const ORIGIN = 'https://app.test'

describe('푸시 주소는 같은 출처 경로만(C-GP4)', () => {
    it.each([
        ['/post/3?comment=4', '/post/3?comment=4'],
        ['/announcement/waiting/21', '/announcement/waiting/21'],
        ['https://app.test/meeting?type=A&id=1#x', '/meeting?type=A&id=1#x'],
        ['meeting', '/meeting']
    ])('%s → %s', (raw, want) => {
        expect(toInternalPath(raw, ORIGIN)).toBe(want)
    })
    it.each([
        'https://evil.test/post/1',
        '//evil.test/x',
        '/\\evil.test',
        // 점 경로를 풀면 pathname 이 //evil.test 가 된다(다시 읽으면 바깥 주소)
        '/.//evil.test',
        '/..//evil.test/x',
        '/%2e%2e//evil.test',
        'javascript:alert(1)',
        '/post/1\n',
        '',
        42,
        null
    ])('거절: %s', raw => {
        expect(toInternalPath(raw, ORIGIN)).toBeNull()
    })
    it('FCM_MSG.data.url 을 먼저, 없으면 data.url, 바깥 주소면 첫 화면', () => {
        expect(
            pushTargetPath(
                { url: '/b', FCM_MSG: { data: { url: '/a' } } },
                ORIGIN
            )
        ).toBe('/a')
        expect(pushTargetPath({ url: '/b' }, ORIGIN)).toBe('/b')
        expect(pushTargetPath({ url: 'https://evil.test/' }, ORIGIN)).toBe('/')
        expect(pushTargetPath(null, ORIGIN)).toBe('/')
        // 새 창 주소도 같은 출처에 머문다
        expect(
            planPushClick(
                [],
                pushTargetPath({ url: '/.//evil.test' }, ORIGIN),
                ORIGIN
            )
        ).toEqual({ kind: 'open', url: 'https://app.test/' })
    })
})

describe('새 창 주소', () => {
    it('대기실은 알림함을 거쳐 입장 API 부터', () => {
        expect(pushOpenWindowPath('/announcement/waiting/21')).toBe(
            '/noti?pushOpen=%2Fannouncement%2Fwaiting%2F21'
        )
        expect(pushOpenWindowPath('/invitation/waiting/g12')).toBe(
            '/noti?pushOpen=%2Finvitation%2Fwaiting%2Fg12'
        )
    })
    it('대기실이 아니면 그대로', () => {
        expect(pushOpenWindowPath('/post/1?comment=2')).toBe(
            '/post/1?comment=2'
        )
        expect(pushOpenWindowPath('/announcement/finish/3')).toBe(
            '/announcement/finish/3'
        )
    })
})

describe('열린 창 고르기·처리 계획', () => {
    const a = { url: 'https://app.test/', focused: false, id: 'a' }
    const b = { url: 'https://app.test/noti', focused: true, id: 'b' }
    const other = { url: 'https://other.test/', focused: true, id: 'o' }

    it('같은 출처 중 앞에 있던 창, 없으면 첫 창', () => {
        expect(pickAppWindow([a, b, other], ORIGIN)).toBe(b)
        expect(pickAppWindow([other, a], ORIGIN)).toBe(a)
        expect(pickAppWindow([other], ORIGIN)).toBeNull()
        expect(pickAppWindow([{ url: 'nope' }], ORIGIN)).toBeNull()
    })
    it('주소가 달라도 열린 창이 있으면 그 창으로 메시지(새 창 X)', () => {
        const plan = planPushClick([a], '/post/1', ORIGIN)
        expect(plan).toEqual({
            kind: 'focus',
            client: a,
            message: { type: PUSH_OPEN_MESSAGE, url: '/post/1' }
        })
    })
    it('창이 없으면 새 창. 대기실은 /noti?pushOpen=', () => {
        expect(planPushClick([other], '/post/1', ORIGIN)).toEqual({
            kind: 'open',
            url: 'https://app.test/post/1'
        })
        expect(planPushClick([], '/announcement/waiting/21', ORIGIN)).toEqual({
            kind: 'open',
            url: 'https://app.test/noti?pushOpen=%2Fannouncement%2Fwaiting%2F21'
        })
    })
})

describe('앱이 받는 메시지', () => {
    it('우리 메시지의 같은 출처 경로만', () => {
        expect(
            readPushOpenMessage(
                { type: PUSH_OPEN_MESSAGE, url: '/coupon' },
                ORIGIN
            )
        ).toBe('/coupon')
        expect(
            readPushOpenMessage(
                { type: PUSH_OPEN_MESSAGE, url: 'https://evil.test/' },
                ORIGIN
            )
        ).toBeNull()
        expect(
            readPushOpenMessage({ type: 'other', url: '/x' }, ORIGIN)
        ).toBeNull()
        expect(readPushOpenMessage('x', ORIGIN)).toBeNull()
        expect(readPushOpenMessage(null, ORIGIN)).toBeNull()
    })
})
