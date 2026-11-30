import { create } from 'zustand'

// 화면을 옮긴 뒤에도 보여야 하는 짧은 안내(차단 뒤 뒤로 가기, 약관 동의 뒤 광고성 정보 수신 결과 등). Layout 의 GlobalNotice 가 띄운다.
// action 이 있으면 안내 옆에 버튼(예: 되돌리기)을 둔다. 숨긴 글 카드가 사라져도 안내는 남는다.
export interface NoticeAction {
    label: string
    // 화면을 옮기는 버튼이면 to 를 준다. 안내를 띄운 화면은 이미 닫혔을 수 있어 Layout 쪽에서 옮긴다.
    to?: string
    run?: () => void
}

interface NoticeStore {
    message: string | null
    action: NoticeAction | null
    // 같은 문구를 다시 띄워도 타이머가 새로 돌게 바뀔 때마다 늘린다
    seq: number
    show: (message: string, action?: NoticeAction) => void
    clear: () => void
}

export const useNoticeStore = create<NoticeStore>(set => ({
    message: null,
    action: null,
    seq: 0,
    show: (message, action) =>
        set(state => ({ message, action: action ?? null, seq: state.seq + 1 })),
    clear: () => set({ message: null, action: null })
}))
