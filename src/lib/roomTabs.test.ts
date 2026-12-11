import { describe, expect, it } from 'vitest'

import { createRoomTabWatch, OTHER_TAB_WINDOW_MS } from './roomTabs'

// 같은 브라우저 다른 탭이 대기실에 붙는지(C-FU2)
type Listener = ((event: MessageEvent) => void) | null
const makeBus = () => {
    const open: {
        onmessage: Listener
        postMessage: (d: unknown) => void
        close: () => void
    }[] = []
    const openChannel = () => {
        const ch = {
            onmessage: null as Listener,
            postMessage: (data: unknown) => {
                for (const c of open)
                    if (c !== ch) c.onmessage?.({ data } as MessageEvent)
            },
            close: () => {
                open.splice(open.indexOf(ch), 1)
            }
        }
        open.push(ch)
        return ch
    }
    return { openChannel, open }
}

describe('createRoomTabWatch', () => {
    it('다른 탭이 붙은 뒤 정한 시간 안이면 알아챈다. 내 알림은 세지 않는다', () => {
        let t = 0
        const bus = makeBus()
        const me = createRoomTabWatch({
            room: 'invitation:1',
            openChannel: bus.openChannel,
            now: () => t,
            tabId: 'me'
        })
        const other = createRoomTabWatch({
            room: 'announcement:2',
            openChannel: bus.openChannel,
            now: () => t,
            tabId: 'other'
        })
        me.announce()
        expect(me.otherTabOpened()).toBe(false)
        other.announce()
        expect(me.otherTabOpened()).toBe(true)
        t += OTHER_TAB_WINDOW_MS + 1
        expect(me.otherTabOpened()).toBe(false)
        me.close()
        expect(bus.open).toHaveLength(1)
    })

    it('모양이 다른 메시지는 버린다', () => {
        const bus = makeBus()
        const me = createRoomTabWatch({
            room: 'r',
            openChannel: bus.openChannel,
            tabId: 'me'
        })
        const raw = bus.openChannel()
        raw.postMessage({ type: 'other' })
        raw.postMessage('room-open')
        expect(me.otherTabOpened()).toBe(false)
    })

    it('BroadcastChannel 이 없거나 열지 못해도 멈추지 않는다', () => {
        const none = createRoomTabWatch({ room: 'r', openChannel: () => null })
        none.announce()
        expect(none.otherTabOpened()).toBe(false)
        none.close()
        const broken = createRoomTabWatch({
            room: 'r',
            openChannel: () => {
                throw new Error('SecurityError')
            }
        })
        expect(broken.otherTabOpened()).toBe(false)
    })
})
