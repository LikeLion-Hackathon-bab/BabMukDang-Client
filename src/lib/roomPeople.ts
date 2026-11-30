// 조율방 참여자 이름·사진 찾기. 서버가 보내는 userId 는 숫자일 때도 문자열일 때도 있어 문자열로 비교한다.
export type RoomPerson = {
    userId: string | number
    username?: string
    userProfileImageURL?: string
}

export function findPerson<T extends RoomPerson>(
    people: T[],
    userId: string | number | null | undefined
): T | undefined {
    if (userId === null || userId === undefined) return undefined
    return people.find(p => String(p.userId) === String(userId))
}

/**
 * 채팅·카드에 보이는 이름. 방 명단의 닉네임이 먼저다(위쪽 친구 칩과 같은 이름).
 * 명단에 없으면(나간 사람) 메시지에 실려 온 이름, 그것도 없으면 '알 수 없음'.
 */
export function displayName(
    people: RoomPerson[],
    userId: string | number | null | undefined,
    fallback?: string
): string {
    const name = findPerson(people, userId)?.username?.trim()
    if (name) return name
    const sent = fallback?.trim()
    return sent || '알 수 없음'
}

// 사진이 없을 때 첫 글자 바탕색. 같은 사람은 늘 같은 색이 되도록 id 로 고른다
const INITIAL_COLORS = [
    '#FFE3D3',
    '#FFF0C2',
    '#DDF3E4',
    '#DCEBFF',
    '#ECE1FF',
    '#FFDDE6'
]
export function initialColor(userId: string | number): string {
    const key = String(userId)
    let h = 0
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
    return INITIAL_COLORS[h % INITIAL_COLORS.length]
}
