import { create } from 'zustand'

// 화면을 옮긴 뒤에도 보여야 하는 짧은 안내(차단 뒤 뒤로 가기 등). Layout 의 GlobalNotice 가 띄운다.
interface NoticeStore {
    message: string | null
    // 같은 문구를 다시 띄워도 타이머가 새로 돌게 바뀔 때마다 늘린다
    seq: number
    show: (message: string) => void
    clear: () => void
}

export const useNoticeStore = create<NoticeStore>(set => ({
    message: null,
    seq: 0,
    show: message => set(state => ({ message, seq: state.seq + 1 })),
    clear: () => set({ message: null })
}))
