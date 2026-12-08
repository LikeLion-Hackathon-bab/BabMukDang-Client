// 화면별 스크롤 위치(ST-01·FL-04). 스크롤은 창이 아니라 <main> 이 하므로 브라우저가 되돌려 주지 않는다.
// - 열람 기록 한 칸(location.key)마다 main.scrollTop 을 적어 두고, 뒤로·앞으로 가기(POP) 때 되돌린다.
// - 메모리에 두고 sessionStorage 에도 옮겨 적는다. 새로고침한 뒤 뒤로 가도 위치가 남고, 탭을 닫으면 사라진다.
// - 칸이 끝없이 늘지 않게 최근 MAX_ENTRIES 개만 남긴다.
const STORAGE_KEY = 'bmd.mainScroll'
export const MAX_ENTRIES = 40

let memory: Map<string, number> | null = null

function storage(): Storage | null {
    try {
        return typeof window === 'undefined' ? null : window.sessionStorage
    } catch {
        return null
    }
}

function load(): Map<string, number> {
    if (memory) return memory
    memory = new Map()
    try {
        const raw = storage()?.getItem(STORAGE_KEY)
        const list = raw ? (JSON.parse(raw) as unknown) : null
        if (Array.isArray(list))
            for (const item of list) {
                if (
                    Array.isArray(item) &&
                    typeof item[0] === 'string' &&
                    typeof item[1] === 'number' &&
                    Number.isFinite(item[1]) &&
                    item[1] >= 0
                )
                    memory.set(item[0], item[1])
            }
    } catch {
        // 깨진 값이면 빈 기록으로 시작한다
    }
    return memory
}

export function readScrollMemory(key: string): number | null {
    const v = load().get(key)
    return v === undefined ? null : v
}

/** 위치를 적는다. 저장소에 옮겨 적는 일은 flushScrollMemory 가 한다(스크롤마다 쓰지 않게). */
export function writeScrollMemory(key: string, top: number) {
    const m = load()
    // 가장 최근 칸이 뒤로 가도록 지우고 다시 넣는다(Map 은 넣은 순서를 지킨다)
    m.delete(key)
    m.set(key, Math.max(0, Math.round(top)))
    while (m.size > MAX_ENTRIES) {
        const oldest = m.keys().next().value
        if (oldest === undefined) break
        m.delete(oldest)
    }
}

export function flushScrollMemory() {
    if (!memory) return
    try {
        storage()?.setItem(STORAGE_KEY, JSON.stringify([...memory.entries()]))
    } catch {
        // 저장소가 가득 차도 메모리 기록으로 앱 안 뒤로 가기는 된다
    }
}

/** 지금 높이로 target 까지 내려갈 수 있는가. 데이터가 늦게 와서 짧으면 기다린다. */
export function canReach(
    target: number,
    scrollHeight: number,
    clientHeight: number
) {
    return scrollHeight - clientHeight >= target - 1
}

/** 시험용: 메모리 기록을 비운다(다음 읽기 때 저장소에서 다시 읽는다). */
export function resetScrollMemoryForTest() {
    memory = null
}
