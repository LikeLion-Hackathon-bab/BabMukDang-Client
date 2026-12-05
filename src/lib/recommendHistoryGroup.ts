import { parseServerTime } from './serverTime'

// 지난 추천 기록에서 연달아 같은 결과를 받은 줄을 한 줄로 접는다(AI2-06).
// 첫 메뉴·메뉴 수·고른 메뉴·평가가 모두 같고, 묶음의 첫 줄(가장 최근)에서 10분 안일 때만 접는다.
// 기록은 최신순으로 온다. 접힌 줄은 첫 줄을 보이고 받은 횟수(count)를 단다.

export const HISTORY_FOLD_WINDOW_MS = 10 * 60_000

type FoldableRow = {
    createdAt: string
    topLabel: string | null
    itemCount: number
    selected: { code: string; label: string } | null
    rating: string | null
}

const sameResult = (a: FoldableRow, b: FoldableRow) =>
    a.topLabel === b.topLabel &&
    a.itemCount === b.itemCount &&
    (a.selected?.code ?? null) === (b.selected?.code ?? null) &&
    (a.rating ?? null) === (b.rating ?? null)

export function foldHistoryRows<T extends FoldableRow>(
    rows: T[]
): { row: T; count: number }[] {
    const out: { row: T; count: number; at: number }[] = []
    for (const row of rows) {
        const at = parseServerTime(row.createdAt).getTime()
        const last = out[out.length - 1]
        if (
            last &&
            sameResult(last.row, row) &&
            Number.isFinite(at) &&
            Number.isFinite(last.at) &&
            Math.abs(last.at - at) <= HISTORY_FOLD_WINDOW_MS
        ) {
            last.count += 1
            continue
        }
        out.push({ row, count: 1, at })
    }
    return out.map(({ row, count }) => ({ row, count }))
}
