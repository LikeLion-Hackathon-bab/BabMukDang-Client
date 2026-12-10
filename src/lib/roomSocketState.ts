// 대기실 소켓 상태 계산 중 React 없이 시험할 수 있는 부분(SocketContext 가 쓴다).
import type { RoomLinkState } from '@/components/features/onboarding/RoomConnectionBanner'
import { formatRoomDate } from '@/components/features/onboarding/roomText'
import type { FinalState, FinalStateMessage } from '@/contexts/socket/types'

// restore-pending 거절 뒤 다시 붙기까지 기다리는 시간. 1초에서 시작해 두 배씩, 5초를 넘지 않게
export const restoreRetryDelay = (attempt: number) =>
    Math.min(1000 * 2 ** attempt, 5000)

export type ConnectionFlags = {
    hasSocket: boolean
    connectionFailed: boolean
    connectionDenied: boolean
    online: boolean
    backOnline: boolean
    retrying: boolean
    everOnline: boolean
    /** 다른 탭이 연결을 가져가 이 탭은 다시 붙지 않는다(C-FU2) */
    replaced?: boolean
    /** 사용자 연결이 너무 많다는 거절이 다시 시도 뒤에도 이어진다(C-FU2) */
    busy?: boolean
}

// 위쪽 띠에 보일 연결 상태(ST-03·ST-04, CE-29)
export function linkStateOf(f: ConnectionFlags): RoomLinkState {
    if (f.connectionFailed && f.connectionDenied) return 'denied'
    if (!f.online && f.replaced) return 'replaced'
    if (!f.online && f.busy) return 'busy'
    if (f.online) return f.backOnline ? 'back' : 'online'
    if (f.retrying) return f.everOnline ? 'retrying' : 'connecting'
    if (f.connectionFailed) return 'lost'
    return f.hasSocket ? 'connecting' : 'online'
}

// final-state-response 는 {finalState} 로 감싸 오기도 하고 그대로 오기도 한다
export function unwrapFinalState(
    event: FinalState | { finalState: FinalState } | null
): FinalState | null {
    return event && 'finalState' in event ? event.finalState : event
}

// 태그·토스트에 쓸 확정 값 글자
export function finalStateMessageOf(
    data: FinalState | null
): FinalStateMessage {
    // 빈 값(제외 메뉴 없음, 날짜 미정)은 태그·토스트에 넣지 않는다(N2).
    const excludeMenu = data?.excludeMenu
        ?.map(menu => menu.label)
        .filter(Boolean)
    // 태그·토스트는 서버가 준 글자(사용자 검색어, 사용자가 쓴 식당 이름)를 쓴다(C-KP1)
    const location = data?.location?.label || undefined
    const menu = data?.menu?.label || undefined
    const restaurant = data?.restaurant?.label || undefined
    // 초대방에서 정한 날짜(N3). Socket 은 'YYYY-MM-DD' 또는 'YY. MM. DD'를 준다(17번 N4).
    const date = formatRoomDate(data?.date)
    return {
        date,
        'exclude-menu': excludeMenu?.length ? excludeMenu : undefined,
        location,
        menu,
        restaurant
    }
}

// stage-changed 의 단계 번호(E2E-16-E01)를 지금 아는 번호와 견줘 어떻게 할지 정한다.
// - no-seq: 옛 Socket(번호 없음). 마감을 지우고 그대로 바꾼다
// - stale: 늦게 온 옛 전환. 버린다
// - same: 서버가 다시 보낸 같은 단계(snapshot). 마감만 맞추고 화면·준비 표시는 그대로 둔다
// - advance: 새 단계. 번호가 건너뛰었으면(resync) 방 상태를 다시 받는다
export type StageSeqDecision =
    | { kind: 'no-seq' }
    | { kind: 'stale' }
    | { kind: 'same' }
    | { kind: 'advance'; seq: number; resync: boolean }

export function decideStageSeq(
    data: { stageSeq?: unknown; snapshot?: unknown; stage?: unknown },
    known: number,
    freshConnect: boolean,
    currentStage: string
): StageSeqDecision {
    const seq = typeof data?.stageSeq === 'number' ? data.stageSeq : undefined
    if (seq === undefined) return { kind: 'no-seq' }
    // 늦게 온 옛 전환만 버린다. 연결 뒤 첫 상태와 서버가 다시 보낸 상태(snapshot)는 지금 값이다
    const authoritative = freshConnect || data.snapshot === true
    if (seq < known && !authoritative) return { kind: 'stale' }
    if (data.snapshot === true && seq === known && data.stage === currentStage)
        return { kind: 'same' }
    return { kind: 'advance', seq, resync: known > 0 && seq > known + 1 }
}
