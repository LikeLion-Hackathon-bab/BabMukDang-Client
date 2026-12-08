import type React from 'react'

// 카드처럼 안에 여러 덩어리가 든 클릭 요소를 버튼으로 노출한다(role=button, Tab 초점, Enter/Space 실행).
// <button>으로 바꾸면 안쪽 div 배치·글자 정렬이 바뀌는 카드에 쓴다. selected를 주면 aria-pressed로 선택 상태를 알린다.
export function pressable(
    onActivate: () => void,
    options: { selected?: boolean; label?: string; disabled?: boolean } = {}
) {
    return {
        role: 'button',
        tabIndex: options.disabled ? -1 : 0,
        'aria-pressed': options.selected,
        'aria-label': options.label,
        'aria-disabled': options.disabled || undefined,
        onClick: options.disabled ? undefined : onActivate,
        onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
            if (e.target !== e.currentTarget || options.disabled) return
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onActivate()
            }
        }
    } as const
}
