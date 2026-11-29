import type { Post, PostResponse, PostUpdateRequest } from '@/apis/dto'
import { announcementFormProblem } from './announcementForm'

// E2E-11 공고 수정. 서버(PATCH /posts/{id})와 같은 규칙을 화면에서 먼저 본다.
// - 바꾼 칸만 보낸다. 바뀐 게 없으면 보내지 않는다.
// - 시간이나 장소를 바꾸면 서버가 참여자의 참여를 풀고 알린다(다시 참여해야 함). 화면은 그 전에 확인을 받는다.
// - 모집 인원은 남는 참여자 수보다 커야 한다.

const minute = (value: string | undefined) => (value ?? '').slice(0, 16)

export function editDraftOf(post: PostResponse): Post {
    return {
        message: post.message ?? '',
        location: post.location ?? '',
        targetCount: post.targetCount,
        meetingAt: minute(post.meetingAt)
    }
}

export function isScheduleChanged(post: PostResponse, draft: Post) {
    return (
        minute(draft.meetingAt) !== minute(post.meetingAt) ||
        draft.location.trim() !== (post.location ?? '').trim()
    )
}

// 서버에 보낼 값. 바뀐 칸이 없으면 null
export function editPatch(
    post: PostResponse,
    draft: Post
): PostUpdateRequest | null {
    const patch: PostUpdateRequest = { version: post.version ?? 0 }
    const message = draft.message.trim()
    const location = draft.location.trim()
    if (message !== (post.message ?? '').trim()) patch.message = message
    if (location !== (post.location ?? '').trim()) patch.location = location
    if (minute(draft.meetingAt) !== minute(post.meetingAt))
        patch.meetingAt = minute(draft.meetingAt)
    if (draft.targetCount !== post.targetCount)
        patch.targetCount = draft.targetCount
    return Object.keys(patch).length > 1 ? patch : null
}

// 수정 버튼을 막는 이유. 빈 문자열이면 통과
export function editProblem(post: PostResponse, draft: Post, now = Date.now()) {
    // 시간을 고치지 않았으면 지난 시간 검사는 하지 않는다(서버도 보낸 시간만 본다).
    // 만날 시간이 지났어도 모집 중이면 메시지·인원은 고칠 수 있다
    const sameTime = minute(draft.meetingAt) === minute(post.meetingAt)
    const form = announcementFormProblem(
        sameTime ? { ...draft, meetingAt: '9999-12-31T23:59' } : draft,
        now
    )
    if (form) return form
    const staying = isScheduleChanged(post, draft)
        ? 0
        : post.participants.length
    if (draft.targetCount <= staying)
        return `모집 인원은 지금 참여한 ${staying}명보다 많아야 해요.`
    if (!editPatch(post, draft)) return '바꾼 내용이 없어요.'
    return ''
}
