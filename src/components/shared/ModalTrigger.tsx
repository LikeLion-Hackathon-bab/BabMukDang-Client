export function ModalTrigger({
    forId,
    children,
    className,
    disabled
}: {
    forId?: string
    children: React.ReactNode
    className?: string
    disabled?: boolean
}) {
    // 네이티브 popovertarget은 button에서만 동작한다. 클릭·탭은 브라우저가 한 번만 처리한다.
    return (
        <button
            type="button"
            aria-haspopup="dialog"
            className={className}
            disabled={disabled}
            popoverTarget={forId ?? 'notify-popover'}
            popoverTargetAction="show">
            {children}
        </button>
    )
}
