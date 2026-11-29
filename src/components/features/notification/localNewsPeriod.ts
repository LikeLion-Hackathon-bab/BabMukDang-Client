// 시안 1232:25679 동네 소식 카드 아래 줄: "~2025.8.31까지 · 진행중" / "· 종료".
// period 는 Spring 이 준 글자 그대로라 형식이 정해져 있지 않다. 마지막 날짜(2025.8.31, 2025-08-31, 2025/8/31)를
// 찾을 수 있을 때만 진행중·종료를 붙이고, 못 찾으면 글자만 보여 준다.
export function localNewsStatus(
    period: string | null,
    now: Date = new Date()
): '진행중' | '종료' | null {
    if (!period) return null
    const dates = [
        ...period.matchAll(
            /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g
        )
    ]
    const last = dates[dates.length - 1]
    if (!last) return null
    const [y, m, d] = [Number(last[1]), Number(last[2]), Number(last[3])]
    // 끝나는 날 하루가 다 지나야 종료. 달에 없는 날(6월 31일)은 Date 가 다음 달로 넘기므로 그대로 둔다.
    const end = new Date(y, m - 1, d + 1)
    if (Number.isNaN(end.getTime())) return null
    return now < end ? '진행중' : '종료'
}
