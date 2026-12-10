import type { NotificationItem } from '@/apis/notification'
import { apiErrorOf } from '@/lib/serverCopy'

// 운영자가 숨긴 내 글(E-05)을 열었을 때 "없는 글"과 구분해 안내한다(C-UX2).
// 서버는 숨긴 글을 누구에게나 404 로 준다. 그래서 둘 중 하나로 내 숨긴 글인지 안다.
// 1) 서버가 글쓴이에게만 ARTICLE_HIDDEN 코드를 주는 경우(TimeToEat #629 뒤의 서버)
// 2) 옛 서버(ARTICLE_NOT_FOUND)면, 이미 받은 알림 중 이 글의 숨김 알림(CONTENT_HIDDEN, 주소 ?appeal=article-<id>)이 있는 경우.
//    단 그 뒤에 숨김을 푼 알림(CONTENT_RESTORED, 주소 /post/<id>)이 왔으면 숨긴 글이 아니다(C-BV4).
//    풀린 뒤 글쓴이가 지운 글이 '숨겨졌어요'로 보였다.
export const HIDDEN_ARTICLE_CODE = 'ARTICLE_HIDDEN'

export const appealPath = (articleId: number) =>
    `/settings/inquiries/new?appeal=article-${articleId}`

export function isMyHiddenArticle(
    error: unknown,
    articleId: number,
    alarms: readonly NotificationItem[] | undefined
): boolean {
    const { status, code } = apiErrorOf(error)
    if (status !== 404) return false
    if (code === HIDDEN_ARTICLE_CODE) return true
    const hiddenUrl = appealPath(articleId)
    const restoredUrl = `/post/${articleId}`
    let latest: NotificationItem | null = null
    for (const n of alarms ?? []) {
        const mine =
            (n.type === 'CONTENT_HIDDEN' && n.url === hiddenUrl) ||
            (n.type === 'CONTENT_RESTORED' && n.url === restoredUrl)
        if (mine && (!latest || isLater(n, latest))) latest = n
    }
    return latest?.type === 'CONTENT_HIDDEN'
}

// 알림 시각(KST, 같은 형식 문자열)으로 비교하고, 같은 초면 알림 번호가 큰 쪽이 나중이다
function isLater(a: NotificationItem, b: NotificationItem) {
    if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt
    return a.id > b.id
}
