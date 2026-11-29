import { create } from 'zustand'

// 화면을 옮긴 뒤에도 보여야 하는 한 번짜리 안내(예: 약관 동의 뒤 광고성 정보 수신 결과). Layout 이 띄운다.
type NoticeState = {
    message: string | null
    show: (message: string) => void
    clear: () => void
}

export const useNoticeStore = create<NoticeState>(set => ({
    message: null,
    show: message => set({ message }),
    clear: () => set({ message: null })
}))
