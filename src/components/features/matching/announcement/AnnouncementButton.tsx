import {
    useCloseAnnouncement,
    useGetAnnouncements,
    usePostAnnouncement
} from '@/query'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Post, PostResponse } from '@/apis/dto'
import { AnnouncementConfirm } from './AnnouncementConfirm'
import { closeConfirmCopy } from './closeConfirmCopy'
import { useNavigate } from 'react-router-dom'
import { apiErrorOf, springReasonCopy } from '@/lib/serverCopy'

import { announcementFormProblem } from './announcementForm'
import { useNow } from '@/hooks/useNow'

// TimeToEat#461: 모집 중인 공고는 한 사람당 1개
const ALREADY_OPEN = '모집 중인 공고가 이미 있습니다.'

export function AddAnnouncementButton({
    announcementAddData,
    onAlreadyOpen
}: {
    announcementAddData: Post
    // 이미 모집 중인 내 공고가 있을 때. 시트가 '나의 공고'로 바뀌어도 안내가 남도록 시트에 넘긴다
    onAlreadyOpen?: (message: string) => void
}) {
    const [error, setError] = useState('')
    const { refetch } = useGetAnnouncements()
    const { mutate, isPending } = usePostAnnouncement(
        () => {
            setError('')
            refetch()
        },
        e => {
            // 모집 중인 내 공고가 이미 있으면(다른 기기에서 올렸거나 두 번 누름, TimeToEat#461)
            // 안내하고 목록을 다시 불러 시트를 '나의 공고'로 바꾼다
            const { status, message } = apiErrorOf(e)
            const reason = springReasonCopy(e)
            if (status === 409 && message === ALREADY_OPEN && reason) {
                // 다시 불러온 목록에 내 공고가 없으면(그 사이 끝남) 시트가 그대로라 여기에도 남긴다
                setError(reason)
                onAlreadyOpen?.(reason)
                refetch()
                return
            }
            if (reason) {
                setError(reason)
                return
            }
            // 서버 문구("잘못된 요청입니다.")는 화면에 내지 않는다(CE-04).
            setError(
                status === 400 || status === 409
                    ? '입력한 내용을 확인해 주세요. 메시지는 100자까지, 모집 인원은 1명 이상이어야 해요.'
                    : '공고를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        }
    )
    const now = useNow(30_000)
    const problem = announcementFormProblem(announcementAddData, now)
    return (
        <div className="flex flex-col items-center gap-6">
            {/* 시안 1614:15163: 카드 폭의 넓은 둥근 버튼 */}
            <button
                type="button"
                className="bg-gray-7 text-body1-semibold min-h-44 w-full rounded-full px-16 py-10 text-white disabled:opacity-50"
                disabled={Boolean(problem) || isPending}
                aria-describedby={
                    problem ? 'announcement-form-problem' : undefined
                }
                onClick={() => {
                    // 화면의 now는 30초마다 바뀌므로 누르는 순간 시각으로 한 번 더 본다.
                    // Spring은 meetingAt이 과거인지 검사하지 않는다(리뷰 R2)
                    const latest = announcementFormProblem(
                        announcementAddData,
                        Date.now()
                    )
                    if (latest) {
                        setError(latest)
                        return
                    }
                    setError('')
                    mutate({
                        ...announcementAddData,
                        message: announcementAddData.message.trim()
                    })
                }}>
                {isPending ? '올리는 중…' : '공고 업로드하기'}
            </button>
            {problem && (
                <p
                    id="announcement-form-problem"
                    className="text-caption-medium text-gray-6 text-center">
                    {problem}
                </p>
            )}
            {error && <p role="alert">{error}</p>}
        </div>
    )
}
// 인원이 다 차지 않아도 작성자가 모집을 마감할 수 있다(TimeToEat#478). 참여자가 없으면 함께할 사람이
// 없으니 마감 대신 취소(⋮)로 안내하고, 되돌릴 수 없는 일이라 확인창을 한 번 띄운다
export function CloseAnnouncementButton({
    announcement
}: {
    announcement: PostResponse | null | undefined
}) {
    const navigate = useNavigate()
    const cache = useQueryClient()
    const [error, setError] = useState('')
    const [confirm, setConfirm] = useState(false)
    const { mutate: closeAnnouncement, isPending } = useCloseAnnouncement(
        () => {
            setConfirm(false)
            navigate('/noti')
        },
        // 실패해도 아무 안내가 없었다(CE-18).
        e => {
            setConfirm(false)
            // 그 사이 참여자가 나갔거나 모집 시간이 끝났을 수 있으니 공고를 다시 불러 버튼 상태를 맞춘다
            cache.invalidateQueries({ queryKey: ['announcements'] })
            setError(
                springReasonCopy(e) ||
                    '공고를 마감하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        }
    )
    const announcementId = announcement?.postId
    const joined = announcement?.participants?.length ?? 0
    const pending = announcement?.pendingCount ?? 0
    const canClose = Boolean(announcementId) && joined > 0

    return (
        <>
            <button
                type="button"
                className="bg-gray-7 text-body1-semibold min-h-44 w-full rounded-full px-16 py-10 text-white disabled:opacity-50"
                disabled={!canClose || isPending}
                aria-describedby={
                    canClose ? undefined : 'close-announcement-hint'
                }
                onClick={() => {
                    setError('')
                    setConfirm(true)
                }}>
                지금 마감하기
            </button>
            {!canClose && (
                <p
                    id="close-announcement-hint"
                    className="text-caption-medium text-gray-6 text-center break-keep">
                    참여한 친구가 생기면 인원이 다 차지 않아도 마감할 수 있어요.
                    함께할 친구가 없으면 ⋮에서 취소해 주세요.
                </p>
            )}
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-gray-6 text-center break-keep">
                    {error}
                </p>
            )}
            <AnnouncementConfirm
                open={confirm}
                id="close-announcement-modal"
                title="지금 모집을 마감할까요?"
                description={closeConfirmCopy(joined, pending)}
                confirmText="마감하기"
                pendingText="마감하는 중…"
                cancelText="더 기다리기"
                pending={isPending}
                onConfirm={() => {
                    if (announcementId && !isPending)
                        closeAnnouncement(announcementId)
                }}
                onClose={() => setConfirm(false)}
            />
        </>
    )
}
