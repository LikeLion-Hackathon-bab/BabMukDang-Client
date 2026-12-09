import { cn } from '@/lib/utils'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import React, { useEffect, useId, useRef, useState } from 'react'

type PopoverElement = HTMLDivElement & {
    showPopover?: () => void
    hidePopover?: () => void
}

interface BaseModalProps {
    open?: boolean
    id?: string
    className?: string
    style?: React.CSSProperties
    onClose?: () => void
    onAccept?: (announcementId?: string) => void
    // 제목 요소가 없는 모달의 이름(있으면 aria-labelledby 대신 쓴다)
    ariaLabel?: string
    // 열려 있는 동안 방문 기록을 하나 넣어, 뒤로가기(카카오톡 인앱 ‹, 안드로이드 뒤로)로 페이지 대신 모달만 닫는다
    closeOnBack?: boolean
    children?: React.ReactElement<BaseModalChildrenProps>
}
export interface BaseModalChildrenProps {
    open?: boolean
    id?: string
    // 모달 제목 요소에 붙일 id(BaseModal이 aria-labelledby로 가리킨다)
    titleId?: string
    onClose?: () => void
    onAccept?: (announcementId?: string) => void
}

export function BaseModal({
    open,
    id = 'notify-popover',
    className,
    style,
    onClose,
    onAccept,
    ariaLabel,
    closeOnBack = false,
    children
}: BaseModalProps) {
    const popoverRef = useRef<PopoverElement | null>(null)
    const titleId = useId()
    // 네이티브 popover의 실제 열림 상태(여는 버튼·Esc·바깥 누름 모두 toggle 이벤트로 알 수 있다)
    const [shown, setShown] = useState(false)
    const closingByUs = useRef(false)
    const onCloseRef = useRef(onClose)
    onCloseRef.current = onClose

    useEffect(() => {
        const el = popoverRef.current
        if (!el) return
        if (open) {
            el.showPopover?.()
        } else if (el.matches(':popover-open')) {
            el.hidePopover?.()
        }
    }, [open])

    useEffect(() => {
        const el = popoverRef.current
        if (!el) return
        const onToggle = (e: Event) => {
            const next = (e as ToggleEvent).newState === 'open'
            setShown(next)
            // Esc·바깥 누름으로 브라우저가 닫은 경우에도 부모 상태를 맞춘다.
            if (!next && !closingByUs.current) onCloseRef.current?.()
            closingByUs.current = false
        }
        el.addEventListener('toggle', onToggle)
        return () => el.removeEventListener('toggle', onToggle)
    }, [])

    // 열린 동안 바깥은 inert(C-AX10). popover 는 #root 안에 있어 조상은 두고 형제만 막는다
    useDialogFocus(popoverRef, shown, undefined, { inertOutside: true })

    // 시트가 열린 채 새로고침하면 모달 표시가 남은 기록에 서게 된다. 그 표시를 지워 뒤로가기가 헛돌지 않게 한다.
    useEffect(() => {
        if (closeOnBack && window.history.state?.modal) {
            const { modal: _drop, ...rest } = window.history.state
            void _drop
            window.history.replaceState(rest, '')
        }
    }, [closeOnBack])

    // 뒤로가기로 닫기. 열릴 때 같은 주소로 기록을 하나 넣고, 뒤로가기(popstate)가 오면 모달만 닫는다.
    // 닫기 버튼·바깥 누름·Esc 로 닫히면 넣었던 기록을 되돌려 기록이 쌓이지 않게 한다.
    useEffect(() => {
        if (!closeOnBack || !shown) return
        const marker = `modal:${id}`
        let pushed = true
        window.history.pushState(
            { ...(window.history.state ?? {}), modal: marker },
            ''
        )
        const onPop = () => {
            // 닫은 직후 다시 열었을 때 앞서 부른 back() 이 늦게 도착한 경우: 아직 모달 기록 위면 무시
            if (!pushed || window.history.state?.modal === marker) return
            pushed = false
            const el = popoverRef.current
            if (el?.matches(':popover-open')) {
                closingByUs.current = true
                el.hidePopover?.()
            }
            onCloseRef.current?.()
        }
        window.addEventListener('popstate', onPop)
        return () => {
            window.removeEventListener('popstate', onPop)
            if (pushed && window.history.state?.modal === marker)
                window.history.back()
        }
    }, [closeOnBack, shown, id])

    const hide = () => {
        const el = popoverRef.current
        if (el?.matches(':popover-open')) {
            closingByUs.current = true
            el.hidePopover?.()
        }
    }

    const handleClose = () => {
        hide()
        onClose?.()
    }

    const handleAccept = () => {
        onAccept?.()
        hide()
    }

    return (
        <div
            id={id}
            ref={popoverRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={ariaLabel ? undefined : titleId}
            aria-label={ariaLabel}
            tabIndex={-1}
            className={cn(
                // 폭은 앱 틀까지만. 화면 전체 폭이면 PC에서 하단 시트 모양 모달이 화면 끝까지 펼쳐진다(MB-05)
                'popover-overlay w-app bg-transparent px-35',
                className
            )}
            style={style}
            popover="auto">
            {React.isValidElement(children) &&
                React.cloneElement(children, {
                    titleId,
                    onClose: handleClose,
                    onAccept: handleAccept
                })}
        </div>
    )
}
