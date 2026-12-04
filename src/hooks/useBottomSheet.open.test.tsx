import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type React from 'react'
import { useBottomSheet } from './useBottomSheet'

afterEach(cleanup)

// 높이 644 시트, 내비 90, 노출 75 (공고 시트 값)
const SNAPS = [0, 644 - 90]
let last = { translateY: NaN, open: () => {}, close: () => {} }
function Probe({ start }: { start: number }) {
    const { containerRef, translateY, open, close } = useBottomSheet({
        snapPoints: SNAPS,
        initialSnapPoint: start,
        initialExposure: 75
    })
    last = { translateY, open, close }
    return <div ref={containerRef as React.RefObject<HTMLDivElement>} />
}

describe('공고 시트 열린 위치', () => {
    it('눌러서 열어도 처음부터 열린 채 시작한 것과 같은 위치다', () => {
        render(<Probe start={1} />)
        const startedOpen = last.translateY
        cleanup()
        render(<Probe start={0} />)
        act(() => last.open())
        // 예전에는 노출 높이(75)만큼 더 올라가 시트 아래와 내비 사이에 흰 빈칸이 생겼다
        expect(last.translateY).toBe(startedOpen)
        expect(last.translateY).toBe(-(644 - 90 - 75))
    })

    it('닫으면 처음 닫힌 위치로 돌아간다', () => {
        render(<Probe start={0} />)
        act(() => last.open())
        act(() => last.close())
        expect(last.translateY).toBe(-0)
    })
})
