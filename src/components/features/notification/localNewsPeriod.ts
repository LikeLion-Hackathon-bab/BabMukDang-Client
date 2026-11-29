// 시안 1232:25679 동네 소식 카드 아래 줄: "~2025.8.31까지 · 진행중" / "· 종료".
// period 는 Spring 이 준 글자 그대로라 형식이 정해져 있지 않다. 끝나는 날짜를 분명히 알 수 있을 때만
// 진행중·종료를 붙이고, 아니면 글자만 보여 준다(틀린 "종료"보다 표시하지 않는 편이 낫다).
const FULL_DATE = /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/

function parseDate(m: RegExpMatchArray): [number, number, number] | null {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
    // 달력에 없는 날(13월, 2월 30일)은 버린다
    const check = new Date(Date.UTC(y, mo - 1, d))
    if (
        check.getUTCFullYear() !== y ||
        check.getUTCMonth() !== mo - 1 ||
        check.getUTCDate() !== d
    )
        return null
    return [y, mo, d]
}

// 끝나는 날짜: "~" 뒤 또는 "까지" 앞의 연·월·일. 시작만 있는 "부터" 형식이나 연도 없는 끝 날짜는 모른다고 본다.
function endDate(period: string): [number, number, number] | null {
    const tilde = period.lastIndexOf('~')
    if (tilde >= 0) {
        const m = period.slice(tilde + 1).match(FULL_DATE)
        return m ? parseDate(m) : null
    }
    const until = period.indexOf('까지')
    if (until >= 0) {
        const all = [
            ...period.slice(0, until).matchAll(new RegExp(FULL_DATE, 'g'))
        ]
        const last = all[all.length - 1]
        return last ? parseDate(last) : null
    }
    return null
}

export function localNewsStatus(
    period: string | null,
    now: Date = new Date()
): '진행중' | '종료' | null {
    if (!period) return null
    const end = endDate(period)
    if (!end) return null
    const [y, m, d] = end
    // 끝나는 날(한국 시각) 하루가 다 지나야 종료: 다음 날 00:00 KST = 전날 15:00 UTC
    const endUtc = Date.UTC(y, m - 1, d + 1) - 9 * 3600e3
    return now.getTime() < endUtc ? '진행중' : '종료'
}
