// 알림 '밀어서 지우기' 안내(C-QA14). 밀기는 눈에 보이지 않는 동작이라 처음 몇 번은 알려 준다.
// 한 번이라도 밀어서 삭제 버튼을 열면 다시 보이지 않는다. 열지 않아도 MAX_SHOWS 번 보인 뒤에는 그만 보인다.
export const SWIPE_HINT_KEY = 'noti.swipeHint'
export const SWIPE_HINT_MAX_SHOWS = 3

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

const DONE = 'done'

// 저장소를 못 쓰면(사파리 사생활 보호 등) 안내를 보이지 않는다. 매번 뜨는 편이 더 성가시다
const read = (storage?: KeyValueStorage): string | null => {
    try {
        return (storage ?? localStorage).getItem(SWIPE_HINT_KEY)
    } catch {
        return DONE
    }
}
const write = (value: string, storage?: KeyValueStorage) => {
    try {
        ;(storage ?? localStorage).setItem(SWIPE_HINT_KEY, value)
    } catch {
        // 저장 못 해도 화면은 그대로 쓴다
    }
}

/** 이번에 안내를 보여야 하는지. 보이면 보인 횟수를 하나 올린다 */
export function takeSwipeHint(storage?: KeyValueStorage): boolean {
    const v = read(storage)
    if (v === DONE) return false
    const shown = Number(v ?? 0)
    if (!Number.isFinite(shown) || shown >= SWIPE_HINT_MAX_SHOWS) return false
    write(String(shown + 1), storage)
    return true
}

/** 사용자가 밀어서 삭제 버튼을 열었다. 이제 안내는 필요 없다 */
export function learnedSwipe(storage?: KeyValueStorage) {
    write(DONE, storage)
}
