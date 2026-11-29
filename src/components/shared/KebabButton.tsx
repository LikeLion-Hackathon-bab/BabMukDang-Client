import { useEffect, useRef, useState } from 'react'
import { KebabIcon } from '@/assets/icons'
import { cn } from '@/lib/utils'

export interface KebabMenuItem {
    label: string
    onSelect: () => void
}

// items 를 주면 그 목록을, 없으면 예전처럼 '삭제하기' 하나(onClick)를 보인다
export function KebabButton({
    onClick,
    items,
    className
}: {
    onClick?: () => void
    items?: KebabMenuItem[]
    className?: string
}) {
    const menu: KebabMenuItem[] =
        items ?? (onClick ? [{ label: '삭제하기', onSelect: onClick }] : [])
    const [open, setOpen] = useState(false)
    const buttonRef = useRef<HTMLButtonElement | null>(null)
    const menuRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            const target = e.target as Node
            if (
                open &&
                !buttonRef.current?.contains(target) &&
                !menuRef.current?.contains(target)
            ) {
                setOpen(false)
            }
        }
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('keydown', handleEsc)
        document.addEventListener('touchstart', handleClickOutside)
        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('keydown', handleEsc)
            document.removeEventListener('touchstart', handleClickOutside)
        }
    }, [open])

    return (
        <div className={cn('relative inline-flex', className)}>
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="더보기"
                onClick={() => setOpen(v => !v)}
                className="relative flex flex-row items-center justify-center before:absolute before:top-1/2 before:left-1/2 before:size-44 before:-translate-1/2 before:content-['']">
                <KebabIcon aria-hidden="true" />
            </button>

            {open && (
                <div
                    ref={menuRef}
                    role="menu"
                    className="shadow-drop-1 rounded-8 absolute top-full right-0 z-50 mt-8 flex flex-shrink-0 flex-col gap-4 bg-white px-12 py-6">
                    {menu.map(item => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false)
                                item.onSelect()
                            }}
                            className="text-body2-medium text-gray-7 block min-h-32 w-full text-left text-nowrap">
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
