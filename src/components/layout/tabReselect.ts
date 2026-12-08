// 지금 화면의 아래 탭을 다시 눌렀을 때 보내는 알림. detail 은 탭 경로.
// 화면이 받아서 맨 위로 가거나 새로고침한다(홈: C-PTR1).
export const TAB_RESELECT_EVENT = 'app:tab-reselect'

export function notifyTabReselect(path: string) {
    window.dispatchEvent(new CustomEvent(TAB_RESELECT_EVENT, { detail: path }))
}
