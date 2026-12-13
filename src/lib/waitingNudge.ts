// 대기실 재촉 알림(C-UX12)에서 아직 준비하지 않은 친구를 고른다.
// ready-state-changed 는 준비한 수만 주므로, 누를 때 Socket 에 ready-users 로 지금 준비한 사람을 묻는다.

type ReadyUsersSocket = {
    timeout?: (ms: number) => {
        emitWithAck: (event: string, payload: unknown) => Promise<unknown>
    }
}

export const READY_USERS_TIMEOUT_MS = 3000

/** 지금 준비한 사람 id. 옛 Socket(이벤트 없음)·끊김·시간 초과면 null */
export async function askReadyUserIds(
    socket: ReadyUsersSocket | null | undefined
): Promise<string[] | null> {
    if (!socket?.timeout) return null
    try {
        const res = (await socket
            .timeout(READY_USERS_TIMEOUT_MS)
            .emitWithAck('ready-users', {})) as { readyUserIds?: unknown }
        const ids = res?.readyUserIds
        if (!Array.isArray(ids)) return null
        return ids.map(String)
    } catch {
        return null
    }
}

/** 나를 뺀 참여자 중 아직 준비하지 않은 사람의 회원 번호 */
export function lateFriendIds(
    participants: { userId: string }[],
    myId: string | number | null | undefined,
    readyUserIds: string[]
): number[] {
    const ready = new Set(readyUserIds)
    return participants
        .map(p => String(p.userId))
        .filter(id => id !== String(myId) && !ready.has(id))
        .map(Number)
        .filter(id => Number.isSafeInteger(id) && id > 0)
}
