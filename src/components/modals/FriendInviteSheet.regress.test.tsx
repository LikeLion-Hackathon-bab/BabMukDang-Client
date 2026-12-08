import { act, cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { BaseModal } from './BaseModal'
import { useSheetDragClose } from '@/hooks/useSheetDragClose'

// jsdom 은 popover 를 모른다. 열림 상태와 toggle 이벤트만 흉내 낸다.
beforeAll(() => {
    const proto = HTMLElement.prototype as HTMLElement & {
        showPopover: () => void
        hidePopover: () => void
    }
    const open = new WeakSet<Element>()
    const fire = (el: Element, newState: string) => {
        const e = new Event('toggle')
        Object.assign(e, { newState })
        el.dispatchEvent(e)
    }
    proto.showPopover = function () {
        open.add(this)
        fire(this, 'open')
    }
    proto.hidePopover = function () {
        open.delete(this)
        fire(this, 'closed')
    }
    const matches = Element.prototype.matches
    Element.prototype.matches = function (sel: string) {
        if (sel === ':popover-open') return open.has(this)
        return matches.call(this, sel)
    }
})

afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

describe('친구 초대 시트: 뒤로가기로 닫기', () => {
    it('아직 모달 기록 위에서 온 늦은 popstate 는 무시한다', () => {
        const onClose = vi.fn()
        const { container } = render(
            <BaseModal
                id="m0"
                closeOnBack
                onClose={onClose}>
                <div />
            </BaseModal>
        )
        const el = container.querySelector('#m0') as HTMLElement & {
            showPopover: () => void
        }
        act(() => el.showPopover())
        act(() => {
            window.dispatchEvent(new PopStateEvent('popstate'))
        })
        expect(onClose).not.toHaveBeenCalled()
        expect(el.matches(':popover-open')).toBe(true)
    })

    it('열리면 기록을 하나 넣고, 뒤로가기(popstate)가 오면 모달만 닫는다', () => {
        const onClose = vi.fn()
        const push = vi.spyOn(window.history, 'pushState')
        const { container } = render(
            <BaseModal
                id="m1"
                closeOnBack
                onClose={onClose}>
                <div />
            </BaseModal>
        )
        const el = container.querySelector('#m1') as HTMLElement & {
            showPopover: () => void
        }
        act(() => el.showPopover())
        expect(push).toHaveBeenCalledTimes(1)
        expect(window.history.state?.modal).toBe('modal:m1')
        act(() => {
            // 실제 뒤로가기처럼 앞 기록(모달 표시 없음)으로 돌아간 뒤 popstate 가 온다
            window.history.replaceState({}, '')
            window.dispatchEvent(new PopStateEvent('popstate'))
        })
        expect(onClose).toHaveBeenCalledTimes(1)
        expect(el.matches(':popover-open')).toBe(false)
        push.mockRestore()
    })

    it('닫기 버튼으로 닫으면 넣었던 기록을 되돌린다', () => {
        const back = vi
            .spyOn(window.history, 'back')
            .mockImplementation(() => {})
        const { container } = render(
            <BaseModal
                id="m2"
                closeOnBack>
                <div />
            </BaseModal>
        )
        const el = container.querySelector('#m2') as HTMLElement & {
            showPopover: () => void
            hidePopover: () => void
        }
        act(() => el.showPopover())
        act(() => el.hidePopover())
        expect(back).toHaveBeenCalledTimes(1)
        back.mockRestore()
    })

    it('closeOnBack 이 없으면 기록을 건드리지 않는다', () => {
        const push = vi.spyOn(window.history, 'pushState')
        const { container } = render(
            <BaseModal id="m3">
                <div />
            </BaseModal>
        )
        const el = container.querySelector('#m3') as HTMLElement & {
            showPopover: () => void
        }
        act(() => el.showPopover())
        expect(push).not.toHaveBeenCalled()
        push.mockRestore()
    })
})

function Sheet({ onClose }: { onClose: () => void }) {
    const sheetRef = useRef<HTMLDivElement>(null)
    const handleRef = useRef<HTMLDivElement>(null)
    const scrollRef = useRef<HTMLDivElement>(null)
    useSheetDragClose({ sheetRef, handleRef, scrollRef, onClose })
    return (
        <div
            ref={sheetRef}
            data-testid="sheet">
            <div
                ref={handleRef}
                data-testid="handle"
            />
            <div
                ref={scrollRef}
                data-testid="body"
            />
        </div>
    )
}

const touch = (el: Element, type: string, y: number, t: number) => {
    const e = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'touches', {
        value: type === 'touchend' ? [] : [{ clientY: y }]
    })
    Object.defineProperty(e, 'timeStamp', { value: t })
    el.dispatchEvent(e)
    return e
}

describe('친구 초대 시트: 끌어내려 닫기', () => {
    it('손잡이를 충분히 끌어내리면 닫는다', () => {
        vi.useFakeTimers()
        const onClose = vi.fn()
        const { getByTestId } = render(<Sheet onClose={onClose} />)
        const h = getByTestId('handle')
        touch(h, 'touchstart', 100, 0)
        const move = touch(h, 'touchmove', 140, 300)
        expect(move.defaultPrevented).toBe(true)
        touch(h, 'touchmove', 260, 600)
        touch(h, 'touchend', 0, 610)
        vi.advanceTimersByTime(250)
        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('조금만 끌면 제자리로 돌아가고 닫지 않는다', () => {
        vi.useFakeTimers()
        const onClose = vi.fn()
        const { getByTestId } = render(<Sheet onClose={onClose} />)
        const h = getByTestId('handle')
        touch(h, 'touchstart', 100, 0)
        touch(h, 'touchmove', 140, 400)
        touch(h, 'touchend', 0, 800)
        vi.advanceTimersByTime(500)
        expect(onClose).not.toHaveBeenCalled()
        expect(getByTestId('sheet').style.transform).toBe('')
    })

    it('내용이 스크롤된 상태면 아래로 끌어도 시트가 아니라 내용이 움직인다', () => {
        const onClose = vi.fn()
        const { getByTestId } = render(<Sheet onClose={onClose} />)
        const body = getByTestId('body')
        body.scrollTop = 120
        touch(body, 'touchstart', 100, 0)
        const move = touch(body, 'touchmove', 300, 300)
        expect(move.defaultPrevented).toBe(false)
        expect(getByTestId('sheet').style.transform).toBe('')
    })
})
