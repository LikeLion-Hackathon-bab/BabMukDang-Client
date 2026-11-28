import { useEffect, useState } from 'react'

const isTextEntry = (el: Element | null) =>
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLInputElement &&
        ![
            'button',
            'checkbox',
            'radio',
            'range',
            'submit',
            'reset',
            'file',
            'color',
            'image',
            'hidden'
        ].includes(el.type)) ||
    (el instanceof HTMLElement && el.isContentEditable)

// 가상 키보드가 열렸는지 추정한다. 글 입력란에 초점이 있고, 보이는 화면 높이(visualViewport, 없으면 innerHeight)가
// 키보드 없이 본 최대 높이보다 150px 넘게 줄었으면 열린 것으로 본다.
// iOS(레이아웃 높이는 그대로, visualViewport만 줄어듦)와 Android resizes-content(innerHeight가 줄어듦) 모두 잡는다.
export function useVirtualKeyboardOpen() {
    const [open, setOpen] = useState(false)
    useEffect(() => {
        let baseWidth = window.innerWidth
        let baseHeight = window.innerHeight
        const update = () => {
            const vv = window.visualViewport
            const height = Math.min(
                window.innerHeight,
                vv ? vv.height * vv.scale : Infinity
            )
            if (window.innerWidth !== baseWidth) {
                // 회전 등 폭이 바뀌면 기준 높이를 다시 잡는다.
                baseWidth = window.innerWidth
                baseHeight = window.innerHeight
            }
            const focused = isTextEntry(document.activeElement)
            if (!focused) baseHeight = Math.max(baseHeight, window.innerHeight)
            setOpen(focused && baseHeight - height > 150)
        }
        const later = () => setTimeout(update, 0)
        window.addEventListener('resize', update)
        window.visualViewport?.addEventListener('resize', update)
        document.addEventListener('focusin', later)
        document.addEventListener('focusout', later)
        update()
        return () => {
            window.removeEventListener('resize', update)
            window.visualViewport?.removeEventListener('resize', update)
            document.removeEventListener('focusin', later)
            document.removeEventListener('focusout', later)
        }
    }, [])
    return open
}
