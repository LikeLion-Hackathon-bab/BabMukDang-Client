import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useEffect } from 'react'
import { useHeaderStore } from '@/store/headerStore'
import { useHeader, useHeaderConfig } from './useHeader'

// 화면은 머리말 액션만 쓰고, 머리말 설정(config)은 Header 하나만 읽는다(CQ-11).
// 화면이 setTitle 을 불러도 그 화면이 다시 그려지지 않아야 한다.
afterEach(() => {
    cleanup()
    act(() => useHeaderStore.getState().resetHeader())
})

describe('useHeader 구독 범위', () => {
    it('setTitle 을 부른 화면은 한 번만 그려진다', () => {
        let renders = 0
        function Page() {
            renders++
            const { setTitle } = useHeader()
            useEffect(() => {
                setTitle('약관 및 동의')
            }, [setTitle])
            return null
        }
        render(<Page />)
        expect(useHeaderStore.getState().config.title).toBe('약관 및 동의')
        expect(renders).toBe(1)
    })

    it('머리말 버튼·제목이 바뀌어도 화면은 다시 그려지지 않고 Header 쪽만 다시 그려진다', () => {
        let pageRenders = 0
        let headerRenders = 0
        let seenTitle: string | undefined
        function Page() {
            pageRenders++
            useHeader()
            return null
        }
        function HeaderProbe() {
            headerRenders++
            seenTitle = useHeaderConfig().title
            return null
        }
        render(
            <>
                <Page />
                <HeaderProbe />
            </>
        )
        act(() => {
            useHeaderStore.getState().setTitle('매칭')
            useHeaderStore.getState().hideLeftButton()
        })
        expect(pageRenders).toBe(1)
        expect(headerRenders).toBe(2)
        expect(seenTitle).toBe('매칭')
    })

    it('액션은 렌더마다 같은 함수다(effect 의존성에 넣어도 다시 돌지 않는다)', () => {
        const seen: unknown[] = []
        function Page() {
            const { setTitle, resetHeader } = useHeader()
            seen.push(setTitle, resetHeader)
            return null
        }
        const { rerender } = render(<Page />)
        rerender(<Page />)
        expect(seen[0]).toBe(seen[2])
        expect(seen[1]).toBe(seen[3])
    })
})
