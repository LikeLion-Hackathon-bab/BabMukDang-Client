import { useEffect, useRef, useState } from 'react'
import { KebabIcon } from '@/assets/icons'
import { cn } from '@/lib/utils'

export interface KebabMenuItem {
    label: string
    onSelect: () => void
    danger?: boolean
}

// 더보기(⋮) 메뉴. items 가 없으면 예전처럼 '삭제하기' 하나만 둔다.
export function KebabButton({
    onClick,
    items,
    label = '더보기',
    className,
    hitAlign = 'center'
}: {
    onClick?: () => void
    items?: KebabMenuItem[]
    label?: string
    className?: string
    /**
     * 누르는 영역(투명 ::before 44px)을 어디에 둘지(C-FU6). center 는 아이콘 가운데.
     * end 는 오른쪽(화면 여백 쪽)으로 밀어, 바로 왼쪽 버튼(댓글 답글 등)을 덮지 않는다
     */
    hitAlign?: 'center' | 'end'
}) {
    const menuItems: KebabMenuItem[] =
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
                aria-label={label}
                onClick={e => {
                    e.stopPropagation()
                    setOpen(v => !v)
                }}
                className={cn(
                    "relative flex flex-row items-center justify-center before:absolute before:top-1/2 before:size-44 before:content-['']",
                    hitAlign === 'end'
                        ? 'before:-right-20 before:-translate-y-1/2'
                        : 'before:left-1/2 before:-translate-1/2'
                )}>
                <KebabIcon aria-hidden="true" />
            </button>

            {open && (
                <div
                    ref={menuRef}
                    role="menu"
                    className="shadow-drop-1 rounded-8 absolute top-full right-0 z-50 mt-8 flex flex-shrink-0 flex-col bg-white px-12 py-6">
                    {menuItems.map(item => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            onClick={e => {
                                // 캐러셀 카드처럼 누름을 받는 부모로 올라가지 않게 한다
                                e.stopPropagation()
                                setOpen(false)
                                // 메뉴 항목은 곧 사라지므로 초점을 ⋮ 버튼에 먼저 돌려 둔다. 그래야 이어서 뜬 확인창이
                                // 닫힐 때 초점이 ⋮ 로 돌아온다(DS-25)
                                buttonRef.current?.focus({
                                    preventScroll: true
                                })
                                item.onSelect()
                            }}
                            className={`text-body2-medium flex min-h-44 items-center text-left text-nowrap ${
                                item.danger ? 'text-primary-700' : 'text-gray-7'
                            }`}>
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
