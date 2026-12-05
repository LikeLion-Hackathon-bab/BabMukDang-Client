import { create } from 'zustand'

// 메뉴 빼기 단계에서 내가 고른 개수. 아래 고정 버튼(레이아웃)이 이름을 고르는 데 쓴다(DS-25, DW4-20).
// 0개면 '빼지 않고 넘어가기', 1개 이상이면 '뺄 메뉴 선택 완료'
export const useExcludeChoiceStore = create<{
    mineCount: number
    setMineCount: (n: number) => void
}>(set => ({
    mineCount: 0,
    setMineCount: mineCount => set({ mineCount })
}))
