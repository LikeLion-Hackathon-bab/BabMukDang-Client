// 보낸 뒤 돌아갈 곳. 들어오는 곳이 모두 매칭 > 초대장 탭이고, 거기에 '보낸 초대장' 목록이 있다.
export const AFTER_SEND_PATH = '/matching?tab=invitation'
export const SENT_SECTION_ID = 'sent-invitations'
// 매칭 화면에서 들어올 때 붙이는 표시. 있으면 뒤로 가서 들어온 자리로 돌아간다.
export const FROM_MATCHING = { from: 'matching' } as const

// AI 메뉴 추천에서 '이 메뉴로 친구 초대하기'를 누르면 초대 문구를 미리 채운다.
// 친구를 고르는 단계를 거치므로 sessionStorage 에 두고, 초대장 화면이 연 뒤 지운다. 10분 지나면 버린다.
const DRAFT_KEY = 'invite.draft'
const DRAFT_TTL_MS = 10 * 60 * 1000
// Spring InvitationRequest @Size(max=100)
const MESSAGE_MAX = 100

export const menuInviteDraft = (menu: string) =>
    `오늘 ${menu.trim()} 어때? 같이 먹자!`.slice(0, MESSAGE_MAX)

export const saveInviteDraft = (text: string) => {
    try {
        sessionStorage.setItem(
            DRAFT_KEY,
            JSON.stringify({ text, at: Date.now() })
        )
    } catch {
        // 저장 못 하면 기본 문구로 보낸다.
    }
}

// 렌더 중에 여러 번 불려도 같은 값을 준다. 지우기는 clearInviteDraft 로 따로 한다.
export const peekInviteDraft = (): string | null => {
    try {
        const raw = sessionStorage.getItem(DRAFT_KEY)
        if (!raw) return null
        const { text, at } = JSON.parse(raw) as { text?: unknown; at?: unknown }
        if (typeof text !== 'string' || !text.trim()) return null
        if (typeof at !== 'number' || Date.now() - at > DRAFT_TTL_MS)
            return null
        return text.slice(0, MESSAGE_MAX)
    } catch {
        return null
    }
}

export const clearInviteDraft = () => {
    try {
        sessionStorage.removeItem(DRAFT_KEY)
    } catch {
        // 지우지 못해도 10분 뒤엔 쓰지 않는다.
    }
}
