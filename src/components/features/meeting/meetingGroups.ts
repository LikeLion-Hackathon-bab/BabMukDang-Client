import type { MeetingResponse } from '@/apis/meeting'

// 내가 참석을 남겨야 하는 밥약(D-02): 약속 시각이 지나 확인 기간(24시간) 안이고 아직 안 남겼다.
// 목록 카드의 '참석 확인' 표시와 같은 기준이다.
export const needsAttendance = (
    meeting: Pick<
        MeetingResponse,
        'canConfirmAttendance' | 'myAttendance' | 'status'
    >
) =>
    meeting.canConfirmAttendance === true &&
    !meeting.myAttendance &&
    meeting.status !== 'CANCELLED'

// 탭별 목록. 예정 탭 맨 위에 '참석 확인이 필요해요' 묶음을 따로 둔다(약속 시각이 지나 isCompleted 라
// 지난 탭으로만 가면, 기본 탭에서 사라져 확인 기간을 놓친다). 지난 탭에는 그대로 남는다.
export function meetingSections(
    meetings: readonly MeetingResponse[],
    filterKey: string
): { pending: MeetingResponse[]; list: MeetingResponse[] } {
    if (filterKey === 'past')
        return { pending: [], list: meetings.filter(m => m.isCompleted) }
    return {
        // 서버 목록은 시각 내림차순이다. 마감이 가까운(먼저 만난) 밥약이 위로 오게 뒤집는다
        pending: meetings.filter(needsAttendance).reverse(),
        // 예정 밥약도 가까운 약속이 위로 오게 뒤집는다. 달력·예약 앱처럼 곧 있을 일이 먼저다(C-QA4).
        // 'M월 d일'에 연도가 없어 직접 정렬하면 연말→연초가 틀리므로 서버 순서를 뒤집기만 한다
        list: meetings.filter(m => !m.isCompleted).reverse()
    }
}
