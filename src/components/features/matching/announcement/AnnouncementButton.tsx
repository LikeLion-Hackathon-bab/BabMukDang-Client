import { MutalButtonSmall } from '@/components'
import {
    useCloseAnnouncement,
    useGetAnnouncements,
    usePostAnnouncement
} from '@/query'
import { useState } from 'react'
import { Post } from '@/apis/dto'
import { useNavigate } from 'react-router-dom'
import { isAxiosError } from 'axios'

import { ANNOUNCEMENT_MESSAGE_MAX } from './announcementRules'
import { isPastMeetingAt } from './announcementMeetingTime'
import { useNow } from '@/hooks/useNow'

// 등록 전에 알 수 있는 문제(14번 A1). 빈 문자열이면 통과.
// 시간은 오늘 기준으로만 고르므로, 시트를 연 채 그 시각이 지나면 다시 고르게 한다.
export function announcementFormProblem(data: Post, now = Date.now()): string {
    const message = data.message?.trim() ?? ''
    if (!message) return '친구들에게 전할 메시지를 적어 주세요.'
    if (message.length > ANNOUNCEMENT_MESSAGE_MAX)
        return `메시지는 ${ANNOUNCEMENT_MESSAGE_MAX}자까지 쓸 수 있어요.`
    if (!data.meetingAt) return '만날 시간을 골라 주세요.'
    if (isPastMeetingAt(data.meetingAt, now))
        return '이미 지난 시간이에요. 다시 골라 주세요.'
    if (!data.location.trim()) return '만날 장소를 정해 주세요.'
    if (!(data.targetCount > 0)) return '모집 인원을 정해 주세요.'
    return ''
}

export function AddAnnouncementButton({
    announcementAddData
}: {
    announcementAddData: Post
}) {
    const [error, setError] = useState('')
    const { refetch } = useGetAnnouncements()
    const { mutate, isPending } = usePostAnnouncement(
        () => {
            setError('')
            refetch()
        },
        e => {
            const status = isAxiosError(e) ? e.response?.status : undefined
            const message = isAxiosError(e)
                ? (e.response?.data as { message?: string } | undefined)
                      ?.message
                : undefined
            setError(
                status === 400 || status === 409
                    ? message || '입력한 내용을 확인해 주세요.'
                    : '공고를 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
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
                onClick={() =>
                    mutate({
                        ...announcementAddData,
                        message: announcementAddData.message.trim()
                    })
                }>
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
export function CloseAnnouncementButton({
    announcementId
}: {
    announcementId: number | undefined
}) {
    const navigate = useNavigate()
    const { mutate: closeAnnouncement } = useCloseAnnouncement(
        () => {
            navigate('/noti')
        },
        error => {
            console.log(error)
        }
    )
    const handleCloseAnnouncement = () => {
        if (announcementId) {
            closeAnnouncement(announcementId)
        }
    }

    return (
        <MutalButtonSmall
            text="공고 마감하기"
            onClick={handleCloseAnnouncement}></MutalButtonSmall>
    )
}
