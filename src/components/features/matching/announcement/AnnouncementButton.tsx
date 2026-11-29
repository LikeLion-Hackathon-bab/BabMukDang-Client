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

import { announcementFormProblem } from './announcementForm'
import { useNow } from '@/hooks/useNow'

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
