import { useSyncExternalStore } from 'react'

import type { MenuPick } from '@/lib/pullRefresh'
import type { PullPhase } from '@/hooks/usePullToRefresh'

// 당겨서 새로고침 안내가 보여 줄 값. 홈 화면 전체를 다시 그리지 않고 안내만 다시 그리려고
// React 상태 대신 작은 저장소에 둔다(C-PTR2).
type State = { phase: PullPhase; menu: MenuPick | null; meal: string }

let state: State = { phase: 'idle', menu: null, meal: '' }
const listeners = new Set<() => void>()

export function setPullIndicator(next: Partial<State>) {
    const merged = { ...state, ...next }
    if (
        merged.phase === state.phase &&
        merged.menu === state.menu &&
        merged.meal === state.meal
    )
        return
    state = merged
    listeners.forEach(l => l())
}

const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
}

export function usePullIndicator(): State {
    return useSyncExternalStore(subscribe, () => state)
}
