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

// 등록 전에 알 수 있는 문제(14번 A1). 빈 문자열이면 통과.
export function announcementFormProblem(data: Post): string {
    const message = data.message?.trim() ?? ''
    if (!message) return '친구들에게 전할 메시지를 적어 주세요.'
    if (message.length > ANNOUNCEMENT_MESSAGE_MAX)
        return `메시지는 ${ANNOUNCEMENT_MESSAGE_MAX}자까지 쓸 수 있어요.`
    if (!data.meetingAt) return '만날 날짜와 시간을 골라 주세요.'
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
    const problem = announcementFormProblem(announcementAddData)
    return (
        <div className="flex flex-col items-center gap-6">
            <button
                type="button"
                className="min-h-44 rounded-full bg-black px-16 py-8 text-white disabled:opacity-50"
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
                {isPending ? '등록하는 중…' : '공고 등록하기'}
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
