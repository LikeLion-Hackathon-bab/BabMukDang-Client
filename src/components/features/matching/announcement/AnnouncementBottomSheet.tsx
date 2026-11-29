import { BottomSheet } from '../BottomSheet'
import { springReasonCopy } from '@/lib/serverCopy'
import {
    AddAnnouncementButton,
    CloseAnnouncementButton
} from './AnnouncementButton'
import { AddAnnouncementCard } from './AddAnnouncementCard'
import { CloseAnnouncementCard } from './CloseAnnouncementCard'
import { KebabButton } from '@/components'
import { Post, PostResponse } from '@/apis/dto'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useDeleteAnnouncement } from '@/query'
import { defaultMeetingAt } from './announcementMeetingTime'

export function AnnouncementBottomSheet({
    isAdd,
    myAnnouncement
}: {
    isAdd: boolean
    myAnnouncement: PostResponse | null
}) {
    const [announcementAddData, setAnnouncementAddData] = useState<Post>({
        location: '',
        message: '',
        targetCount: 2,
        // 시간 입력은 오늘 기준이라(피그마 1614:15163) 지금 뒤 가장 가까운 30분 단위로 시작한다
        meetingAt: defaultMeetingAt(Date.now())
    })
    const cache = useQueryClient()
    const { mutate: deleteAnnouncement, isPending: isDeleting } =
        useDeleteAnnouncement(
            () => cache.invalidateQueries({ queryKey: ['announcements'] }),
            // 참여자가 있거나 마감된 공고는 다시 해도 지울 수 없어서 이유를 알려 준다(CE-19).
            e =>
                window.alert(
                    springReasonCopy(e) ||
                        '공고를 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
        )
    const handleDelete = () => {
        if (!myAnnouncement?.postId || isDeleting) return
        if (!window.confirm('공고를 삭제할까요?')) return
        deleteAnnouncement(myAnnouncement.postId)
    }
    return (
        <BottomSheet initialExposure={75}>
            <div className="relative flex h-full w-full flex-col items-center justify-baseline gap-35 bg-gradient-to-b from-white to-[#FED9CB] pt-12">
                {!isAdd && (
                    <KebabButton
                        className="absolute top-8 right-20"
                        onClick={handleDelete}
                    />
                )}
                <span
                    className={`text-body1-semibold ${
                        isAdd ? 'text-gray-5' : 'text-primary-main'
                    }`}>
                    {isAdd ? '공고 추가하기' : '나의 공고'}
                </span>
                <div className="flex w-280 flex-col gap-12">
                    {isAdd ? (
                        <>
                            <AddAnnouncementCard
                                announcementAddData={announcementAddData}
                                setAnnouncementAddData={setAnnouncementAddData}
                            />
                            <AddAnnouncementButton
                                announcementAddData={announcementAddData}
                            />
                        </>
                    ) : (
                        <>
                            <CloseAnnouncementCard
                                announcement={
                                    myAnnouncement || ({} as PostResponse)
                                }
                            />
                            <CloseAnnouncementButton
                                announcementId={myAnnouncement?.postId}
                            />
                        </>
                    )}
                </div>
            </div>
        </BottomSheet>
    )
}
