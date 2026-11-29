// 조율방 단계 마감(Socket stage-changed·stage-timer). 마감은 서버가 정하고, 화면은 남은 시간만 그린다.
// 이 기기 시계가 틀려도 맞게 보이도록 serverNow 와의 차이(offset)로 서버 시각을 짐작한다.
export type StageTimer = {
    stage: string
    deadlineAt: number
    // 서버 시각 - 이 기기 시각. 남은 시간 = deadlineAt - (Date.now() + offset)
    offset: number
    extended: boolean
    extendMs: number
}
// stage-changed·stage-timer 의 마감 정보를 화면 값으로. 마감이 없으면 null
export const toStageTimer = (
    data: {
        stage?: unknown
        deadlineAt?: unknown
        serverNow?: unknown
        extended?: unknown
        extendMs?: unknown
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
        extendMs: typeof data.extendMs === 'number' ? data.extendMs : 60_000
    }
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
