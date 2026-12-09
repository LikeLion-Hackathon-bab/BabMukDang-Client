import { HIDDEN_ARTICLE_CODE } from '@/lib/hiddenArticle'
import { apiErrorOf } from '@/lib/serverCopy'
import { parseServerTime } from '@/lib/serverTime'

// 사진·끼니는 올린 뒤 24시간(홈에 보이는 동안)만 바꾼다. 서버(ARTICLE_EDIT_WINDOW_CLOSED)와 같은 규칙.
export const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000

export const canChangePhotoAndMeal = (createdAt: string, now = Date.now()) => {
    // 서버 시각은 오프셋 없는 KST 문자열이다. 브라우저 시간대로 읽으면 UTC 기기에서 9시간 어긋난다
    const posted = parseServerTime(createdAt).getTime()
    return Number.isFinite(posted) && now - posted <= EDIT_WINDOW_MS
}

// 서버 오류 코드 → 화면 문구. 표에 없으면 기본 문구.
export const editErrorCopy = (error: unknown): string => {
    const { status, code } = apiErrorOf(error)
    if (code === 'ARTICLE_EDIT_CONFLICT')
        return '다른 기기에서 먼저 고쳤어요. 최신 내용을 불러왔으니 다시 고쳐 주세요.'
    if (code === 'ARTICLE_EDIT_WINDOW_CLOSED')
        return '올린 지 24시간이 지나 사진과 끼니는 바꿀 수 없어요.'
    if (code === 'TAG_REFUSED')
        return '태그를 거절했거나 스스로 푼 친구는 다시 태그할 수 없어요.'
    if (code === 'TAG_NOT_FRIEND') return '친구만 태그할 수 있어요.'
    if (code === 'TAG_NOT_ALLOWED_PRIVATE')
        return '나만 보기 글에는 친구를 새로 태그할 수 없어요.'
    if (code === 'NOT_OWNED_IMAGE' || code === 'INVALID_IMAGE_URL')
        return '이 사진은 쓸 수 없어요. 사진을 다시 골라 주세요.'
    // 고치는 사이 운영자가 숨긴 글(서버는 숨긴 글 고치기를 막는다, TimeToEat #635)
    if (code === HIDDEN_ARTICLE_CODE)
        return '운영정책에 따라 숨겨진 글이라 고칠 수 없어요.'
    if (code === 'NO_PERMISSION' || status === 403)
        return '내가 올린 글만 고칠 수 있어요.'
    if (status === 404) return '글을 찾을 수 없어요. 삭제됐을 수 있어요.'
    if (error instanceof Error && !apiErrorOf(error).status && error.message)
        return error.message // 사진 올리기 단계의 안내(용량·형식)
    return '고친 내용을 저장하지 못했어요. 다시 시도해 주세요.'
}
