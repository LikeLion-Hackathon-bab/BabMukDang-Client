import { client } from './client'

// 사진 인식 메뉴 후보(GET·PUT /api/v1/articles/{articleId}/meal-suggestion). 글쓴이만 부른다.
export type MealSuggestionStatus = 'PENDING' | 'CONFIRMED' | 'DISMISSED'

export interface MealSuggestionCandidate {
    code: string
    label: string
    confidence: number
}

export interface MealSuggestion {
    status: MealSuggestionStatus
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
    return {
        status,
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

/** code가 null이면 '다 아니에요'(이 글의 식사 기록을 지운다). */
export const putMealSuggestion = async (
    articleId: number,
    code: string | null
): Promise<MealSuggestion | null> => {
    const res = await client.put(urlOf(articleId), { code })
    return parseMealSuggestion(res.data)
}
