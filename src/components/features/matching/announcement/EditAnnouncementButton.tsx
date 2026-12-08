import { useState } from 'react'
import type { Post, PostResponse } from '@/apis/dto'
import { useUpdateAnnouncement } from '@/query'
import { apiErrorOf, springReasonCopy } from '@/lib/serverCopy'
import { useNow } from '@/hooks/useNow'
import { editPatch, editProblem, isScheduleChanged } from './announcementEdit'
import { AnnouncementConfirm } from './AnnouncementConfirm'

// E2E-11 '수정 완료'. 시간·장소를 바꾸고 참여한 친구가 있으면 먼저 확인을 받는다
// (서버가 참여를 풀고 알림을 보내며, 친구들은 다시 참여해야 한다).
export function EditAnnouncementButton({
    announcement,
    draft,
    onDone,
    onStale,
    onCancel
}: {
    announcement: PostResponse
    draft: Post
    onDone: (message: string) => void
    onStale: (message: string) => void
    onCancel: () => void
}) {
    const [error, setError] = useState('')
    const [confirm, setConfirm] = useState(false)
    const now = useNow(30_000)
    const problem = editProblem(announcement, draft, now)
    const joined = announcement.participants.length
    const releases = joined > 0 && isScheduleChanged(announcement, draft)
    const { mutate, isPending } = useUpdateAnnouncement(
        () => {
            setConfirm(false)
            onDone(
                releases
                    ? `공고를 고쳤어요. 참여한 친구 ${joined}명에게 다시 참여해 달라고 알렸어요.`
                    : '공고를 고쳤어요.'
            )
        },
        e => {
            setConfirm(false)
            const { status } = apiErrorOf(e)
            const copy = springReasonCopy(e)
            const message =
                copy ||
                (status === 400
                    ? '입력한 내용을 확인해 주세요. 메시지는 100자까지, 모집 인원은 1명 이상이어야 해요.'
                    : '공고를 고치지 못했어요. 잠시 후 다시 시도해 주세요.')
            // 버전이 달라졌거나 마감됐으면 고치던 값을 버리고 새 내용을 다시 보여 준다
            if (status === 409 && !copy?.includes('참여한 친구 수'))
                onStale(message)
            else setError(message)
        }
    )
    const send = () => {
        // 화면의 now는 30초마다 바뀌므로 누르는 순간 시각으로 한 번 더 본다
        const latest = editProblem(announcement, draft, Date.now())
        const patch = editPatch(announcement, draft)
        if (latest || !patch) {
            setError(latest)
            setConfirm(false)
            return
        }
        setError('')
        mutate({ announcementId: announcement.postId, data: patch })
    }
    return (
        <div className="flex flex-col items-center gap-6">
            <div className="flex w-full gap-8">
                <button
                    type="button"
                    onClick={onCancel}
                    className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 flex-1 rounded-full px-16 py-10">
                    그만두기
                </button>
                <button
                    type="button"
                    className="bg-gray-7 text-body1-semibold min-h-44 flex-1 rounded-full px-16 py-10 text-white disabled:opacity-50"
                    disabled={Boolean(problem) || isPending}
                    aria-describedby={
                        problem ? 'announcement-edit-problem' : undefined
                    }
                    onClick={() => (releases ? setConfirm(true) : send())}>
                    {isPending ? '고치는 중…' : '수정 완료'}
                </button>
            </div>
            {problem && (
                <p
                    id="announcement-edit-problem"
                    className="text-caption-medium text-gray-6 text-center">
                    {problem}
                </p>
            )}
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-gray-6 text-center">
                    {error}
                </p>
            )}
            <AnnouncementConfirm
                open={confirm}
                id="edit-announcement-modal"
                title="시간이나 장소를 바꿀까요?"
                description={`참여한 친구 ${joined}명의 참여가 풀려요.\n친구들에게 알림이 가고, 다시 참여해야 해요.`}
                confirmText="바꾸기"
                pendingText="고치는 중…"
                pending={isPending}
                onConfirm={send}
                onClose={() => setConfirm(false)}
            />
        </div>
    )
}
