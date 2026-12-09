// C-AX10: 시트가 열린 동안 바깥은 inert 로 막고(화면 읽기 훑기·바깥 누름), 닫히면 풀고 여는 버튼으로 초점을 돌려준다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { inertOutside } from '@/hooks/inertOutside'
import { SheetDialog } from './SheetDialog'
import { Toast } from './Toast'

afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
})

function Screen() {
    const [open, setOpen] = useState(false)
    return (
        <div>
            <button
                type="button"
                onClick={() => setOpen(true)}>
                열기
            </button>
            <p role="status">알림 칸</p>
            {open && (
                <SheetDialog
                    title="시트"
                    onClose={() => setOpen(false)}>
                    <button type="button">안쪽 버튼</button>
                </SheetDialog>
            )}
        </div>
    )
}

describe('SheetDialog 바깥 inert(C-AX10)', () => {
    it('열면 바깥(#root 쪽)만 막고 시트와 바탕은 그대로, 닫으면 풀고 초점을 돌려준다', () => {
        const { container } = render(<Screen />)
        const opener = screen.getByRole('button', { name: '열기' })
        opener.focus()
        fireEvent.click(opener)

        expect(container.hasAttribute('inert')).toBe(true)
        const dialog = screen.getByRole('dialog', { name: '시트' })
        expect(dialog.closest('[inert]')).toBeNull()
        // 어두운 바탕(닫기)은 막지 않아 눌러서 닫을 수 있다
        const backdrop = screen.getByRole('button', {
            name: '닫기',
            hidden: true
        })
        expect(backdrop.closest('[inert]')).toBeNull()
        // jsdom 은 크기가 없어 첫 버튼 대신 대화상자 자체로 간다. 어느 쪽이든 안쪽이다
        expect(dialog.contains(document.activeElement)).toBe(true)

        fireEvent.click(backdrop)
        expect(screen.queryByRole('dialog')).toBeNull()
        expect(container.hasAttribute('inert')).toBe(false)
        expect(document.activeElement).toBe(opener)
    })
})

describe('inertOutside', () => {
    it('겹쳐 열어도 마지막 것이 닫힐 때 풀고, 원래 inert 이던 것과 알림 영역은 건드리지 않는다', () => {
        document.body.innerHTML = `
            <div id="app"><nav id="nav"></nav><main id="main"><div id="modal"></div><p id="side"></p></main></div>
            <div id="was" inert></div>
            <div id="live" aria-live="polite"></div>
            <div id="sheet"></div>`
        const $ = (id: string) => document.getElementById(id)!
        const closeModal = inertOutside($('modal'))
        expect(
            ['nav', 'side', 'sheet'].map(id => $(id).hasAttribute('inert'))
        ).toEqual([true, true, true])
        // 대화상자의 조상은 막지 않는다
        expect($('app').hasAttribute('inert')).toBe(false)
        expect($('live').hasAttribute('inert')).toBe(false)

        // 위에 또 하나(body 바로 아래 시트)가 열린다
        $('sheet').removeAttribute('inert')
        const closeSheet = inertOutside($('sheet'))
        expect($('app').hasAttribute('inert')).toBe(true)

        // 아래 것이 먼저 닫혀도 위 시트가 막은 것은 남는다
        closeModal()
        expect($('app').hasAttribute('inert')).toBe(true)
        closeSheet()
        expect($('app').hasAttribute('inert')).toBe(false)
        expect($('nav').hasAttribute('inert')).toBe(false)
        expect($('was').hasAttribute('inert')).toBe(true)
    })
})

describe('토스트 자리(C-AX10)', () => {
    it('시트가 열린 동안에도 토스트 자리는 막지 않아 안내가 읽힌다', () => {
        function WithToast() {
            const [open, setOpen] = useState(false)
            return (
                <div>
                    <button
                        type="button"
                        onClick={() => setOpen(true)}>
                        열기
                    </button>
                    <Toast open={open}>저장하지 못했어요.</Toast>
                    {open && (
                        <SheetDialog
                            title="시트"
                            onClose={() => setOpen(false)}>
                            <button type="button">안쪽 버튼</button>
                        </SheetDialog>
                    )}
                </div>
            )
        }
        const { container } = render(<WithToast />)
        fireEvent.click(screen.getByRole('button', { name: '열기' }))
        expect(container.hasAttribute('inert')).toBe(true)
        const region = document.getElementById('toast-region')!
        expect(region.parentElement).toBe(document.body)
        expect(region.closest('[inert]')).toBeNull()
        expect(screen.getByRole('status').textContent).toBe(
            '저장하지 못했어요.'
        )
    })
})
