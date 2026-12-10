import { client } from './client'

// 사진 인식 메뉴 후보(GET·PUT /api/v1/articles/{articleId}/meal-suggestion). 글쓴이만 부른다.
export type MealSuggestionStatus = 'PENDING' | 'CONFIRMED' | 'DISMISSED'
// 사진 인식 작업 상태. 예전 서버는 이 값을 주지 않아 SUCCEEDED로 본다.
export type MealAnalysisStatus =
    | 'PENDING'
    | 'PROCESSING'
    | 'SUCCEEDED'
    | 'FAILED'
    | 'SKIPPED'
const ANALYSIS: MealAnalysisStatus[] = [
    'PENDING',
    'PROCESSING',
    'SUCCEEDED',
    'FAILED',
    'SKIPPED'
]

export interface MealSuggestionCandidate {
    code: string
    label: string
    confidence: number
}

// 같이 먹은 메뉴의 종류. 서버가 메뉴 목록으로 정한다(MAIN = 한 끼 식사, SIDE = 반찬·곁들이)
export type MealExtraKind = 'MAIN' | 'SIDE'

export interface MealExtra {
    code: string
    label: string
    kind: MealExtraKind
}

export interface MealExtraCandidate extends MealExtra {
    confidence: number
}

// 같이 먹은 메뉴는 한 글에 이만큼까지 기록한다(서버도 같은 수로 막는다)
export const MEAL_EXTRAS_MAX = 5

export interface MealSuggestion {
    status: MealSuggestionStatus
    analysis: MealAnalysisStatus
    // 글쓴이가 바꾼 횟수. PUT에 다시 보내면 다른 기기에서 먼저 바꿨을 때 409를 받는다
    revision: number | null
    current: { code: string; label: string } | null
    candidates: MealSuggestionCandidate[]
    // 같이 먹은 메뉴(저장된 것)와 사진에서 더 찾은 후보. 대표와 같은 코드는 서버가 뺀다.
    // 예전 서버는 이 둘을 주지 않는다(undefined). 그때는 화면에서 영역을 숨긴다.
    extras?: MealExtra[]
    extraCandidates?: MealExtraCandidate[]
}

const kindOf = (value: unknown): MealExtraKind =>
    value === 'MAIN' ? 'MAIN' : 'SIDE'

// 배열이 아니면 undefined(예전 서버). 모양이 틀린 항목은 버리고, 같은 코드는 한 번만 둔다
function parseExtras(value: unknown): MealExtraCandidate[] | undefined {
    if (!Array.isArray(value)) return undefined
    const seen = new Set<string>()
    const list: MealExtraCandidate[] = []
    for (const item of value as Record<string, unknown>[]) {
        if (
            !item ||
            typeof item.code !== 'string' ||
            typeof item.label !== 'string' ||
            seen.has(item.code)
        )
            continue
        seen.add(item.code)
        list.push({
            code: item.code,
            label: item.label,
            kind: kindOf(item.kind),
            confidence:
                typeof item.confidence === 'number' ? item.confidence : 0
        })
    }
    return list
}

// 글 상세·댓글처럼 article 컨트롤러는 본문을 그대로 준다. 회원 쪽 응답처럼
// {code, message, data}로 감싸서 와도 읽도록 둘 다 받는다. 본문이 없으면(204) null.
export function parseMealSuggestion(body: unknown): MealSuggestion | null {
    if (!body || typeof body !== 'object') return null
    const wrapped = body as { data?: unknown; status?: unknown }
    const raw =
        wrapped.status === undefined &&
        wrapped.data &&
        typeof wrapped.data === 'object'
            ? (wrapped.data as Record<string, unknown>)
            : (body as Record<string, unknown>)
    const status = raw.status
    if (
        status !== 'PENDING' &&
        status !== 'CONFIRMED' &&
        status !== 'DISMISSED'
    )
        return null
    const current = raw.current as MealSuggestion['current'] | undefined
    const candidates = Array.isArray(raw.candidates)
        ? (raw.candidates as MealSuggestionCandidate[]).filter(
              c =>
                  c && typeof c.code === 'string' && typeof c.label === 'string'
          )
        : []
    const analysis = ANALYSIS.includes(raw.analysis as MealAnalysisStatus)
        ? (raw.analysis as MealAnalysisStatus)
        : 'SUCCEEDED'
    const revision =
        typeof raw.revision === 'number' && Number.isInteger(raw.revision)
            ? raw.revision
            : null
    const parsed: MealSuggestion = {
        status,
        analysis,
        revision,
        current: current && typeof current.label === 'string' ? current : null,
        candidates
    }
    const extras = parseExtras(raw.extras)
    const extraCandidates = parseExtras(raw.extraCandidates)
    // 대표와 같은 코드는 같이 먹은 메뉴로 보이지 않는다(서버가 빼지만 한 번 더 거른다)
    const notMain = (e: MealExtra) => e.code !== parsed.current?.code
    if (extras)
        parsed.extras = extras
            .filter(notMain)
            .map(({ code, label, kind }) => ({ code, label, kind }))
    if (extraCandidates)
        parsed.extraCandidates = extraCandidates.filter(notMain)
    return parsed
}

const urlOf = (articleId: number) =>
    `${import.meta.env.VITE_BASE_API_URL}/articles/${articleId}/meal-suggestion`

export const getMealSuggestion = async (
    articleId: number
): Promise<MealSuggestion | null> => {
    const res = await client.get(urlOf(articleId))
    if (res.status === 204) return null
    return parseMealSuggestion(res.data)
}

/**
 * code는 후보나 메뉴 목록의 코드. null이면 '다 아니에요'(이 글의 식사 기록을 지운다).
 * customName을 주면 목록에 없는 메뉴를 적은 이름 그대로 기록한다(code는 null로 보낸다).
 * revision은 마지막으로 받은 값. 주면 그 사이 다른 곳에서 바꿨을 때 409가 온다.
 */
export const putMealSuggestion = async (
    articleId: number,
    code: string | null,
    revision?: number | null,
    customName?: string
): Promise<MealSuggestion | null> => {
    const base = customName ? { code: null, customName } : { code }
    const body = typeof revision === 'number' ? { ...base, revision } : base
    const res = await client.put(urlOf(articleId), body)
    return parseMealSuggestion(res.data)
}

/**
 * 같이 먹은 메뉴를 통째로 바꾼다(PUT .../meal-suggestion/extras). 최대 MEAL_EXTRAS_MAX개.
 * 대표 메뉴가 없으면 409, 대표와 같은 코드·없는 코드는 400. revision 이 다르면 409.
 */
export const putMealExtras = async (
    articleId: number,
    codes: string[],
    revision?: number | null
): Promise<MealSuggestion | null> => {
    const body = typeof revision === 'number' ? { codes, revision } : { codes }
    const res = await client.put(`${urlOf(articleId)}/extras`, body)
    return parseMealSuggestion(res.data)
}
