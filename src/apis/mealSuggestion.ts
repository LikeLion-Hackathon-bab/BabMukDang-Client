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

export interface MealSuggestion {
    status: MealSuggestionStatus
    analysis: MealAnalysisStatus
    // 글쓴이가 바꾼 횟수. PUT에 다시 보내면 다른 기기에서 먼저 바꿨을 때 409를 받는다
    revision: number | null
    current: { code: string; label: string } | null
    candidates: MealSuggestionCandidate[]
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
    return {
        status,
        analysis,
        revision,
        current: current && typeof current.label === 'string' ? current : null,
        candidates
    }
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
