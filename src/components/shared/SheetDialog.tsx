import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { useDialogFocus } from '@/hooks/useDialogFocus'
import { useVisualViewportBox } from '@/hooks/useVisualViewportBox'
// 글자 묶음 클래스(text-body1-semibold 등)를 색 클래스와 같이 쓰므로 tailwind-merge 대신 clsx 로 잇는다
import { clsx as cn } from 'clsx'

import { buttonClass } from './buttonStyle'

// 아래에서 올라오는 시트 모양 대화상자(시연 로그인 시트와 같은 모양).
// 캐러셀처럼 transform 이 걸린 부모 안에서도 화면 기준으로 뜨게 body 에 그린다.
// 초점은 useDialogFocus(BaseModal 과 같음): 열리면 안으로, Tab 은 안에서만, 닫히면 여는 버튼으로.
// 열린 동안 바깥(#root 등)은 inert 라 화면 읽기 프로그램도 시트 안만 읽는다(C-AX10).
export function SheetDialog({
    title,
    description,
    onClose,
    children,
    footer,
    variant = 'sheet',
    closeLabel = '닫기'
}: {
    title: string
    description?: ReactNode
    onClose: () => void
    children?: ReactNode
    footer?: ReactNode
    /** sheet: 아래 시트, center: 가운데 확인 창 */
    variant?: 'sheet' | 'center'
    closeLabel?: string
}) {
    const ref = useRef<HTMLDivElement>(null)
    const titleId = useId()
    const descId = useId()
    useDialogFocus(ref, true, onClose, { inertOutside: true })
    // 가상 키보드(C-MB8). iOS Safari·Android Chrome 기본값은 키보드가 올라와도 레이아웃 높이가 그대로라
    // 아래 시트의 버튼이 키보드 뒤로 가고, 브라우저가 화면을 밀어 올려 시트 머리가 잘린다.
    // 키보드가 떠 있는 동안 바깥 틀을 보이는 영역(visualViewport)에 맞춘다(채팅 시트 AX-05 와 같은 방법).
    const box = useVisualViewportBox(true)
    // 시트가 옮겨지거나 줄면 초점 입력이 시트 스크롤 안에서 보이게 한다
    useEffect(() => {
        const active = document.activeElement
        if (
            box &&
            active instanceof HTMLElement &&
            ref.current?.contains(active)
        )
            active.scrollIntoView({ block: 'nearest' })
    }, [box?.top, box?.height])
    const dialog = (
        <div
            data-dialog-layer
            className={cn(
                'fixed inset-0 z-3000 flex justify-center',
                variant === 'sheet' ? 'items-end' : 'items-center px-35'
            )}
            style={
                box
                    ? { top: box.top, height: box.height, bottom: 'auto' }
                    : undefined
            }
            // 포털이라도 React 이벤트는 부모로 올라간다(캐러셀 카드 누름 등). 여기서 끊는다.
            onClick={e => e.stopPropagation()}
            onMouseDown={e => e.stopPropagation()}
            onTouchStart={e => e.stopPropagation()}
            onKeyDown={e => e.stopPropagation()}>
            <button
                type="button"
                aria-label={closeLabel}
                tabIndex={-1}
                className="bg-dim/60 absolute inset-0"
                onClick={onClose}
            />
            <div
                ref={ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descId : undefined}
                tabIndex={-1}
                // 키보드가 떠 있으면 dvh 가 줄지 않으니 보이는 높이로 자른다. 홈 막대는 키보드 뒤라 아래 여백도 줄인다
                style={
                    box
                        ? {
                              maxHeight:
                                  variant === 'sheet'
                                      ? box.height - 8
                                      : box.height - 32,
                              ...(variant === 'sheet' && { paddingBottom: 16 })
                          }
                        : undefined
                }
                className={cn(
                    'relative flex max-h-[90dvh] flex-col gap-16 overflow-y-auto bg-white',
                    // 아래 시트는 화면 끝까지 그려진다(viewport-fit=cover). 아이폰 홈 막대·안드로이드 제스처 막대에
                    // 버튼이 걸치지 않게 아래 여백을 기기 안전 영역+16px 이상으로 둔다(C-AX5)
                    variant === 'sheet'
                        ? 'w-app rounded-t-20 px-20 pt-24 pb-[max(32px,calc(env(safe-area-inset-bottom)+16px))]'
                        : 'rounded-16 w-full max-w-400 px-20 py-24'
                )}>
                <div className="flex flex-col gap-8">
                    <h2
                        id={titleId}
                        className={cn(
                            'text-title2-bold text-black',
                            variant === 'center' && 'text-center'
                        )}>
                        {title}
                    </h2>
                    {description && (
                        <p
                            id={descId}
                            className={cn(
                                'text-body2-medium text-gray-6 break-keep',
                                variant === 'center' && 'text-center'
                            )}>
                            {description}
                        </p>
                    )}
                </div>
                {children}
                {footer}
            </div>
        </div>
    )
    return typeof document === 'undefined'
        ? dialog
        : createPortal(dialog, document.body)
}

// 확인 창: 취소 + 확인 두 버튼
export function ConfirmDialog({
    title,
    description,
    confirmText,
    cancelText = '취소',
    danger = false,
    pending = false,
    error,
    onConfirm,
    onClose,
    children
}: {
    title: string
    description?: ReactNode
    confirmText: string
    cancelText?: string
    danger?: boolean
    pending?: boolean
    error?: string | null
    onConfirm: () => void
    onClose: () => void
    children?: ReactNode
}) {
    return (
        <SheetDialog
            variant="center"
            title={title}
            description={description}
            onClose={onClose}
            footer={
                <div className="flex flex-col gap-12">
                    {error && (
                        <p
                            role="alert"
                            className="text-caption-medium text-primary-700 text-center">
                            {error}
                        </p>
                    )}
                    <div className="flex gap-8">
                        {/* 버튼 모양은 buttonStyle 규칙 하나(C-UI3): 취소 weak, 확인 dark, 되돌릴 수 없는 확인 primary */}
                        <button
                            type="button"
                            onClick={onClose}
                            className={`flex-1 ${buttonClass({ color: 'weak', size: 'lg' })}`}>
                            {cancelText}
                        </button>
                        <button
                            type="button"
                            disabled={pending}
                            aria-busy={pending || undefined}
                            onClick={onConfirm}
                            className={`flex-1 ${buttonClass({
                                color: danger ? 'primary' : 'dark',
                                size: 'lg',
                                off: pending
                            })}`}>
                            {confirmText}
                        </button>
                    </div>
                </div>
            }>
            {children}
        </SheetDialog>
    )
}
