import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { OfflineNotice, OFFLINE_MESSAGE } from './OfflineNotice'
import {
    __setBrowserOnlineForTest,
    registerRoomConnectionBand
} from '@/lib/networkStatus'

// C-FE14: 조율방 연결 띠가 있는 동안에는 아래 오프라인 안내를 겹쳐 띄우지 않는다.
// 오프라인인 채로 조율방에 들어가고 나갈 때(연결 상태는 그대로, 띠만 생기고 없어짐)도 맞게 바뀌어야 한다.
describe('조율방 띠와 오프라인 안내(C-FE14)', () => {
    afterEach(() => {
        cleanup()
        __setBrowserOnlineForTest(true)
    })

    it('오프라인인 채로 조율방에 들어가면 안내를 거두고, 나오면 다시 띄운다', () => {
        __setBrowserOnlineForTest(false)
        render(<OfflineNotice />)
        expect(screen.queryByText(OFFLINE_MESSAGE)).not.toBeNull()
        let leave: () => void = () => {}
        act(() => {
            leave = registerRoomConnectionBand()
        })
        expect(screen.queryByText(OFFLINE_MESSAGE)).toBeNull()
        act(() => leave())
        expect(screen.queryByText(OFFLINE_MESSAGE)).not.toBeNull()
    })

    it('조율방 안에서 끊겨도 아래 안내는 띄우지 않는다', () => {
        const leave = registerRoomConnectionBand()
        render(<OfflineNotice />)
        act(() => __setBrowserOnlineForTest(false))
        expect(screen.queryByText(OFFLINE_MESSAGE)).toBeNull()
        leave()
    })
})
