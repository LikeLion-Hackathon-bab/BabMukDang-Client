import { describe, expect, it } from 'vitest'
import {
    decideStageSeq,
    finalStateMessageOf,
    linkStateOf,
    restoreRetryDelay,
    unwrapFinalState,
    type ConnectionFlags
} from './roomSocketState'

const flags = (over: Partial<ConnectionFlags> = {}): ConnectionFlags => ({
    hasSocket: true,
    connectionFailed: false,
    connectionDenied: false,
    online: false,
    backOnline: false,
    retrying: false,
    everOnline: false,
    ...over
})

describe('restoreRetryDelay', () => {
    it('1·2·4초 뒤 5초에서 멈춘다', () => {
        expect([0, 1, 2, 3, 4].map(restoreRetryDelay)).toEqual([
            1000, 2000, 4000, 5000, 5000
        ])
    })
})

describe('linkStateOf: 위쪽 띠 상태', () => {
    it.each([
        [{ connectionFailed: true, connectionDenied: true }, 'denied'],
        // 거절이 먼저다: 붙어 있어도 denied
        [
            { connectionFailed: true, connectionDenied: true, online: true },
            'denied'
        ],
        [{ online: true }, 'online'],
        [{ online: true, backOnline: true }, 'back'],
        [{ retrying: true, everOnline: true }, 'retrying'],
        [{ retrying: true }, 'connecting'],
        [{ connectionFailed: true }, 'lost'],
        [{}, 'connecting'],
        // 소켓을 만들기 전(로그인 확인 중)에는 띠를 보이지 않는다
        [{ hasSocket: false }, 'online'],
        // 다른 탭이 가져감·연결이 너무 많음(C-FU2). 다시 붙으면 사라진다
        [{ replaced: true, retrying: true }, 'replaced'],
        [{ busy: true, connectionFailed: true }, 'busy'],
        [{ replaced: true, online: true }, 'online']
    ] as const)('%j → %s', (over, want) => {
        expect(linkStateOf(flags(over))).toBe(want)
    })
})

describe('final-state-response', () => {
    it('감싼 값과 그대로 온 값을 같게 읽는다', () => {
        const fs = { menu: { label: '국밥' } }
        expect(unwrapFinalState({ finalState: fs })).toBe(fs)
        expect(unwrapFinalState(fs)).toBe(fs)
        expect(unwrapFinalState(null)).toBeNull()
    })

    it('빈 글자는 태그에 넣지 않고 날짜는 방 날짜 모양으로 바꾼다', () => {
        expect(
            finalStateMessageOf({
                date: '2026-12-09',
                location: { label: '' },
                menu: { label: '국밥' },
                excludeMenu: [{ label: '' }],
                restaurant: { label: '할매국밥' }
            })
        ).toEqual({
            date: expect.any(String),
            'exclude-menu': undefined,
            location: undefined,
            menu: '국밥',
            restaurant: '할매국밥'
        })
        expect(finalStateMessageOf(null)).toEqual({
            date: undefined,
            'exclude-menu': undefined,
            location: undefined,
            menu: undefined,
            restaurant: undefined
        })
    })

    it('제외 메뉴가 있으면 이름 목록으로 준다', () => {
        expect(
            finalStateMessageOf({
                excludeMenu: [{ label: '회' }, { label: '곱창' }]
            })['exclude-menu']
        ).toEqual(['회', '곱창'])
    })
})

describe('decideStageSeq: 단계 번호(E2E-16-E01)', () => {
    it('번호가 없으면(옛 Socket) 그대로 바꾼다', () => {
        expect(decideStageSeq({ stage: 'menu' }, 3, false, 'date')).toEqual({
            kind: 'no-seq'
        })
    })
    it('늦게 온 옛 전환은 버린다', () => {
        expect(
            decideStageSeq({ stage: 'date', stageSeq: 2 }, 3, false, 'menu')
        ).toEqual({ kind: 'stale' })
    })
    it('연결 뒤 첫 상태와 다시 보낸 상태는 번호가 줄어도 받는다', () => {
        expect(
            decideStageSeq({ stage: 'date', stageSeq: 1 }, 3, true, 'menu')
        ).toEqual({ kind: 'advance', seq: 1, resync: false })
        expect(
            decideStageSeq(
                { stage: 'date', stageSeq: 1, snapshot: true },
                3,
                false,
                'menu'
            )
        ).toEqual({ kind: 'advance', seq: 1, resync: false })
    })
    it('같은 단계를 다시 보낸 것은 화면을 그대로 둔다', () => {
        expect(
            decideStageSeq(
                { stage: 'menu', stageSeq: 3, snapshot: true },
                3,
                false,
                'menu'
            )
        ).toEqual({ kind: 'same' })
    })
    it('번호가 건너뛰면 방 상태를 다시 받는다. 처음(0)에서는 받지 않는다', () => {
        expect(
            decideStageSeq({ stage: 'menu', stageSeq: 5 }, 3, false, 'date')
        ).toEqual({ kind: 'advance', seq: 5, resync: true })
        expect(
            decideStageSeq({ stage: 'menu', stageSeq: 4 }, 3, false, 'date')
        ).toEqual({ kind: 'advance', seq: 4, resync: false })
        expect(
            decideStageSeq({ stage: 'menu', stageSeq: 5 }, 0, false, 'date')
        ).toEqual({ kind: 'advance', seq: 5, resync: false })
    })
})
