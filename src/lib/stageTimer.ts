// 조율방 단계 마감(Socket stage-changed·stage-timer). 마감은 서버가 정하고, 화면은 남은 시간만 그린다.
// 이 기기 시계가 틀려도 맞게 보이도록 serverNow 와의 차이(offset)로 서버 시각을 짐작한다.
export type StageTimer = {
    stage: string
    deadlineAt: number
    // 서버 시각 - 이 기기 시각. 남은 시간 = deadlineAt - (Date.now() + offset)
    offset: number
    extended: boolean
    extendMs: number
    // 이 단계에서 더 늘릴 수 있는 횟수(방 전체)
    extendsLeft: number
    // 이 단계에서 늘릴 수 있는 전체 횟수
    extendMax: number
    // 한 사람이 이 단계에서 늘릴 수 있는 횟수(옛 Socket 은 없음)
    extendPerUser: number | null
    // 이 단계에서 사람마다 늘린 횟수
    extendedByUser: Record<string, number>
}
// stage-changed·stage-timer 의 마감 정보를 화면 값으로. 마감이 없으면 null
export const toStageTimer = (
    data: {
        stage?: unknown
        deadlineAt?: unknown
        serverNow?: unknown
        extended?: unknown
        extendMs?: unknown
        extendsLeft?: unknown
        extendMax?: unknown
        extendPerUser?: unknown
        extendedByUser?: unknown
    },
    fallbackStage: string,
    receivedAt = Date.now()
): StageTimer | null => {
    if (typeof data?.deadlineAt !== 'number') return null
    const serverNow =
        typeof data.serverNow === 'number' ? data.serverNow : receivedAt
    return {
        stage: typeof data.stage === 'string' ? data.stage : fallbackStage,
        deadlineAt: data.deadlineAt,
        offset: serverNow - receivedAt,
        extended: data.extended === true,
        extendMs: typeof data.extendMs === 'number' ? data.extendMs : 60_000,
        // 옛 Socket 은 남은 횟수를 보내지 않는다(단계마다 한 번, extended 로만 안다)
        extendsLeft:
            typeof data.extendsLeft === 'number'
                ? data.extendsLeft
                : data.extended === true
                  ? 0
                  : 1,
        extendMax: typeof data.extendMax === 'number' ? data.extendMax : 1,
        extendPerUser:
            typeof data.extendPerUser === 'number' ? data.extendPerUser : null,
        extendedByUser:
            data.extendedByUser && typeof data.extendedByUser === 'object'
                ? (data.extendedByUser as Record<string, number>)
                : {}
    }
}

// 내가 더 늘릴 수 있는 횟수: 방 전체 남은 횟수와 내 한도 중 작은 값
export const myExtendsLeft = (t: StageTimer, myId: string | null) => {
    if (typeof t.extendPerUser !== 'number' || !myId) return t.extendsLeft
    const used = Number(t.extendedByUser?.[myId]) || 0
    return Math.max(0, Math.min(t.extendsLeft, t.extendPerUser - used))
}

// 남은 시간(ms). 서버 시각 기준, 0 아래로 내려가지 않는다
export const remainingMs = (t: StageTimer, now = Date.now()) =>
    Math.max(0, t.deadlineAt - (now + t.offset))

// 2:05 처럼 분:초
export const formatRemaining = (ms: number) => {
    const total = Math.ceil(ms / 1000)
    const m = Math.floor(total / 60)
    const sec = total % 60
    return `${m}:${String(sec).padStart(2, '0')}`
}

// 화면 낭독기용: '2분 5초'
export const spokenRemaining = (ms: number) => {
    const total = Math.ceil(ms / 1000)
    const m = Math.floor(total / 60)
    const sec = total % 60
    if (m === 0) return `${sec}초`
    return sec === 0 ? `${m}분` : `${m}분 ${sec}초`
}

// 재조율(앞 단계로 돌아가기)로 갈 수 있는 단계와 버튼 이름. Socket RECOORDINATE_TARGETS 와 같다
const STAGE_ORDER: Record<'announcement' | 'invitation', string[]> = {
    announcement: [
        'waiting',
        'location',
        'location-vote',
        'exclude-menu',
        'menu',
        'restaurant',
        'finish'
    ],
    invitation: [
        'waiting',
        'date',
        'time',
        'location',
        'location-vote',
        'exclude-menu',
        'menu',
        'restaurant',
        'finish'
    ]
}
const RECOORDINATE_LABEL: Record<string, string> = {
    date: '날짜·시간 다시 고르기',
    'location-vote': '장소 다시 고르기',
    'exclude-menu': '못 먹는 메뉴 다시 고르기',
    menu: '메뉴 다시 고르기'
}

// 지금 단계에서 돌아갈 수 있는 앞 단계들(가까운 순서가 아니라 진행 순서)
export const recoordinateTargets = (
    matchType: 'announcement' | 'invitation',
    stage: string
): { stage: string; label: string }[] => {
    const order = STAGE_ORDER[matchType] ?? STAGE_ORDER.announcement
    const at = order.indexOf(stage)
    if (at < 0 || stage === 'finish') return []
    return order
        .slice(0, at)
        .filter(s => s in RECOORDINATE_LABEL)
        .map(s => ({ stage: s, label: RECOORDINATE_LABEL[s] }))
}
