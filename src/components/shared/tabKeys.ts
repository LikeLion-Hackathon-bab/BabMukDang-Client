import type React from 'react'

// role=tab 목록의 방향키 이동(WAI-ARIA APG Tabs, 자동 활성화): ←/→(또는 ↑/↓)·Home·End로 옆 탭에 초점을 옮기고 고른다.
export function handleTabListKeyDown(
    e: React.KeyboardEvent<HTMLElement>,
    count: number,
    currentIndex: number,
    select: (index: number) => void
) {
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
        next = (currentIndex + 1) % count
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
        next = (currentIndex - 1 + count) % count
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = count - 1
    if (next === null) return
    e.preventDefault()
    select(next)
    const tabs = e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')
    tabs[next]?.focus()
}
