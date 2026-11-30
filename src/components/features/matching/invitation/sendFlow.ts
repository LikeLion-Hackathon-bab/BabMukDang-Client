// 보낸 뒤 돌아갈 곳. 들어오는 곳이 모두 매칭 > 초대장 탭이고, 거기에 '보낸 초대장' 목록이 있다.
export const AFTER_SEND_PATH = '/matching?tab=invitation'
export const SENT_SECTION_ID = 'sent-invitations'
// 매칭 화면에서 들어올 때 붙이는 표시. 있으면 뒤로 가서 들어온 자리로 돌아간다.
export const FROM_MATCHING = { from: 'matching' } as const
