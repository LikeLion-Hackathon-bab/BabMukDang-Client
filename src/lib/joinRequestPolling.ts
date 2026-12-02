import type { PostResponse } from '@/apis/dto'

// 승인제 참가 신청 결과를 새로고침 없이 보여 주기 위한 짧은 폴링 규칙.
// 기다리는 일이 있을 때만, 화면이 보일 때만 묻는다(react-query 는 숨은 탭에서 interval 을 멈춘다).
// 고른 이유는 qa-cloud/join-request-live/DECISIONS.md.
export const JOIN_REQUEST_POLL_MS = 10_000

// 목록에서 결과를 기다리는 일이 있는지.
// - 내가 신청하고 승인을 기다리는 공고(myRequest PENDING)
// - 내가 올린 승인제 공고가 모집 중이면 새 신청이 들어올 수 있다
export function hasJoinRequestWaiting(
    posts: PostResponse[] | null | undefined,
    myId: string | number | null | undefined
): boolean {
    if (!posts) return false
    return posts.some(post => {
        if (post.myRequest === 'PENDING') return true
        const mine =
            myId !== null &&
            myId !== undefined &&
            String(post.author.authorId) === String(myId)
        const open = !post.status || post.status === 'OPEN'
        return mine && open && Boolean(post.approvalRequired)
    })
}

// react-query refetchInterval 에 넣는 값. 기다릴 일이 없으면 false(묻지 않음)
export function joinRequestPollInterval(
    posts: PostResponse[] | null | undefined,
    myId: string | number | null | undefined
): number | false {
    return hasJoinRequestWaiting(posts, myId) ? JOIN_REQUEST_POLL_MS : false
}
