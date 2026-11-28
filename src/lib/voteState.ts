// Socket 이 보내는 표 모양이 바뀌는 중이다.
// 옛 Socket: Set 을 그대로 JSON 으로 보내 `{}`(빈 객체)가 된다. 새 Socket: 투표한 사람 id 배열 또는 표 수.
// 어느 모양이 와도 화면이 깨지지 않게 여기서 맞춘다.

/** 투표한 사람 id 목록. 숫자(표 수만 옴)나 `{}`(옛 Set)면 알 수 없어 빈 배열 */
export function voterIds(value: unknown): string[] {
    if (Array.isArray(value)) return value.map(String)
    return []
}

/** 표 수. 배열이면 길이, 숫자면 그 값. 그 밖(`{}` 옛 Set, null)은 알 수 없어 undefined(0표로 잘못 보이지 않게) */
export function voteCount(value: unknown): number | undefined {
    if (Array.isArray(value)) return value.length
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0)
        return value
    return undefined
}

/** `{후보 id: 표}` 맵에서 내가 투표한 후보 id. 모르면 null */
export function myVotedCandidate(
    voteState: Record<string, unknown> | null | undefined,
    myId: string | null | undefined
): string | null {
    if (!voteState || !myId) return null
    for (const [candidateId, value] of Object.entries(voteState)) {
        if (voterIds(value).includes(String(myId))) return candidateId
    }
    return null
}
