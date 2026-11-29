import { ArticleSummaryResponse } from '@/apis/dto'
import { toMealTimeLabel, MealTime } from '@/constants/post'

// 날짜는 먹은 날(mealDate)을 쓴다. 밤 12시 넘어 올린 야식이 다음 날로 보이지 않게 한다.
// mealDate가 없으면 올린 날(createdAt)로 대신한다.
export const mealDayOf = (
    a: Pick<ArticleSummaryResponse, 'mealDate' | 'createdAt'>
) => {
    const raw = (a.mealDate || a.createdAt || '').split('T')[0]
    const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (!m) return null
    return { key: raw, month: Number(m[2]), day: Number(m[3]) }
}

export type BobHistoryCell = {
    article: ArticleSummaryResponse
    // 날짜가 바뀌는 첫 칸에만 날짜를 보인다(시안 2249:10505).
    dateText: string | null
    meal: MealTime | null
    // 사진 대체 글·링크 이름: "11월 30일 점심 밥 인증"
    label: string
}

export const toBobHistoryCells = (
    list: ArticleSummaryResponse[]
): BobHistoryCell[] => {
    let prevKey: string | null = null
    return list.map(article => {
        const day = mealDayOf(article)
        const meal = toMealTimeLabel(article.mealTime)
        const first = !!day && day.key !== prevKey
        if (day) prevKey = day.key
        const spoken = [day ? `${day.month}월 ${day.day}일` : null, meal]
            .filter(Boolean)
            .join(' ')
        return {
            article,
            dateText: first && day ? `${day.month}/${day.day}` : null,
            meal,
            label: `${spoken ? spoken + ' ' : ''}밥 인증`
        }
    })
}
