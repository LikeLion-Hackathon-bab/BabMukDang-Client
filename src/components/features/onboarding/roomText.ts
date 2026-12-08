import { kstParts, parseServerTime } from '@/lib/serverTime'
// 매칭 단계 안내·태그 문구 도우미(16번 R-2, 17번 N1·N4, F57)

// 'YYYY-MM-DD' 또는 Socket 이 쓰는 'YY. MM. DD' → 'M월 D일'. 모르는 형식은 그대로.
export function formatRoomDate(value?: string | null): string | undefined {
    if (!value) return undefined
    const m = /^(\d{2}|\d{4})\s*[-.]\s*(\d{1,2})\s*[-.]\s*(\d{1,2})/.exec(
        value.trim()
    )
    if (!m) return value
    return `${Number(m[2])}월 ${Number(m[3])}일`
}

// 'HH:mm–HH:mm' 또는 'HH:mm' → '한국 시간 13시' / '한국 시간 13시 30분'
export function formatRoomTime(value?: string | null): string | undefined {
    if (!value) return undefined
    const m = /^(\d{1,2}):(\d{2})/.exec(value.trim())
    if (!m) return undefined
    const minute = Number(m[2])
    return `한국 시간 ${Number(m[1])}시${minute ? ` ${minute}분` : ''}`
}

// 받침 유무에 따른 '로/으로'(ㄹ 받침은 '로')
export function josaRo(word: string): string {
    const trimmed = word.trim()
    const last = trimmed[trimmed.length - 1]
    if (!last) return '로'
    const code = last.charCodeAt(0) - 0xac00
    if (code < 0 || code > 11171) return '로'
    const jong = code % 28
    return jong === 0 || jong === 8 ? '로' : '으로'
}

// 화면 단계(주소의 두 번째 조각) → finalStateMessage 키. 그 단계에서 아직 정하는 중인 값은 태그로 붙이지 않는다.
export const STAGE_RESULT_KEY: Record<string, string> = {
    date: 'date',
    location: 'location',
    'location-vote': 'location',
    'exclude-menu': 'exclude-menu',
    menu: 'menu',
    restaurant: 'restaurant'
}

// 주소 두 번째 조각(단계)에 맞는 안내 문구. 공고방(announcement)과 초대방(invitation)은 문구 표가 다르다.
// 없는 단계면 undefined(제목·설명을 그리지 않음)
export function routeTextByMatchType(
    matchType: 'announcement' | 'invitation',
    pathname: string,
    announcementMap: Record<string, string>,
    invitationMap: Record<string, string>
): string | undefined {
    const map = matchType === 'announcement' ? announcementMap : invitationMap
    const stage = pathname.split('/')[2]
    return Object.prototype.hasOwnProperty.call(map, stage)
        ? map[stage]
        : undefined
}

// SocketContext finalStateMessage 중 결과 토스트가 쓰는 값
export type StageResult = {
    date?: string
    location?: string
    'exclude-menu'?: string[]
    menu?: string
    restaurant?: string
}

// 끝난 단계의 결과 문구. undefined 면 결과(final-state)가 아직 안 온 것이라 기다린다. null 이면 알릴 결과가 없는 단계.
export function stageResultMessage(
    doneStage: string,
    result: StageResult
): string | null | undefined {
    switch (doneStage) {
        case 'date':
            // 시안 F57 '8월 17일로 날짜가 정해졌어요!'
            return result.date
                ? `${result.date}${josaRo(result.date)} 날짜가 정해졌어요!`
                : undefined
        case 'location-vote':
            return result.location
                ? `${result.location}에서 만나요!`
                : undefined
        case 'exclude-menu': {
            // 아무도 빼지 않은 것도 결과다(단계가 끝난 뒤에만 알린다)
            const excluded = result['exclude-menu'] ?? []
            return excluded.length > 0
                ? `${excluded.join(', ')} 메뉴는 빼고 골라요!`
                : '메뉴 제외 없이 진행해요!'
        }
        case 'menu':
            // 시안 F57 '‘햄버거’로 메뉴가 정해졌어요!'
            return result.menu
                ? `‘${result.menu}’${josaRo(result.menu)} 메뉴가 정해졌어요!`
                : undefined
        case 'restaurant':
            return result.restaurant
                ? // 이름을 비우면 '{메뉴} 식당'으로 저장된다(Socket #188). '식당 식당'이 되지 않게
                  `${result.restaurant}${/식당$/.test(result.restaurant.trim()) ? '' : ' 식당'}에서 만나요!`
                : undefined
        default:
            return null
    }
}

// 약속 날짜(초대 'YYYY-MM-DD'·'YY. MM. DD', 공고 'YYYY-MM-DDTHH:mm' 한국 시각)까지 남은 날 → 'D-3' / 'D-Day'.
// 지났거나 읽을 수 없으면 undefined(표시하지 않음). 오늘은 한국 날짜 기준이다(시안 완료 화면 'D-3')
export function dDayLabel(
    value?: string | null,
    now: Date = new Date()
): string | undefined {
    if (!value) return undefined
    let target: number
    if (/T.*([zZ]|[+-]\d{2}:?\d{2})$/.test(value.trim())) {
        // 오프셋이 붙은 시각은 한국 날짜로 바꿔 센다(시간 줄 표시와 같은 날)
        const at = parseServerTime(value)
        if (Number.isNaN(at.getTime())) return undefined
        const { year, month, day } = kstParts(at)
        target = Date.UTC(year, month - 1, day)
    } else {
        const m = /^(\d{2}|\d{4})\s*[-.]\s*(\d{1,2})\s*[-.]\s*(\d{1,2})/.exec(
            value.trim()
        )
        if (!m) return undefined
        const year = m[1].length === 2 ? 2000 + Number(m[1]) : Number(m[1])
        target = Date.UTC(year, Number(m[2]) - 1, Number(m[3]))
    }
    const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(now)
    const [y, mo, d] = today.split('-').map(Number)
    const diff = Math.round((target - Date.UTC(y, mo - 1, d)) / 86400000)
    if (Number.isNaN(diff) || diff < 0) return undefined
    return diff === 0 ? 'D-Day' : `D-${diff}`
}
