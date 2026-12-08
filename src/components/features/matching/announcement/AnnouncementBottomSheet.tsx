import { BottomSheet } from '../BottomSheet'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { springReasonCopy } from '@/lib/serverCopy'
import {
    AddAnnouncementButton,
    CloseAnnouncementButton
} from './AnnouncementButton'
import { AddAnnouncementCard } from './AddAnnouncementCard'
import { CloseAnnouncementCard } from './CloseAnnouncementCard'
import { EditAnnouncementButton } from './EditAnnouncementButton'
import { JoinRequestList } from './JoinRequestList'
import { AnnouncementConfirm } from './AnnouncementConfirm'
import { editDraftOf } from './announcementEdit'
import { KebabButton } from '@/components/shared/KebabButton'
import { Post, PostResponse } from '@/apis/dto'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useCancelAnnouncement } from '@/query'
import { defaultMeetingAt } from './announcementMeetingTime'

export function AnnouncementBottomSheet({
    isAdd,
    myAnnouncement,
    openRequests = false
}: {
    isAdd: boolean
    myAnnouncement: PostResponse | null
    // 참가 신청 알림에서 들어오면(E2E-12 ?requests=) 시트를 연 채로 시작한다
    openRequests?: boolean
}) {
    const [announcementAddData, setAnnouncementAddData] = useState<Post>({
        location: '',
        message: '',
        targetCount: 2,
        // 시간 입력은 오늘 기준이라(피그마 1614:15163) 지금 뒤 가장 가까운 30분 단위로 시작한다
        meetingAt: defaultMeetingAt(Date.now()),
        // E2E-12 승인 후 참여. 기본은 바로 참여
        approvalRequired: false
    })
    // E2E-11: 나의 공고 ⋮ → 수정하기(같은 입력 카드) / 취소하기(확인 뒤 내림)
    const [editing, setEditing] = useState<Post | null>(null)
    const [confirmCancel, setConfirmCancel] = useState(false)
    const [notice, setNotice] = useState('')
    // 모집 중인 공고가 이미 있다는 안내(TimeToEat#461). 나의 공고가 보일 때만 맞는 말이라 따로 둔다
    const [alreadyOpen, setAlreadyOpen] = useState('')
    useEffect(() => {
        if (isAdd) setAlreadyOpen('') // 내 공고가 끝났으면 더는 맞지 않는 안내다
    }, [isAdd])
    const cache = useQueryClient()
    const refresh = () =>
        cache.invalidateQueries({ queryKey: ['announcements'] })
    const { mutate: cancelAnnouncement, isPending: isCanceling } =
        useCancelAnnouncement(
            () => {
                setConfirmCancel(false)
                setEditing(null)
                setNotice('공고를 취소했어요.')
                refresh()
            },
            e => {
                setConfirmCancel(false)
                setNotice(
                    springReasonCopy(e) ||
                        '공고를 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
            }
        )
    const joined = myAnnouncement?.participants.length ?? 0
    const startEdit = () => {
        if (!myAnnouncement) return
        setNotice('')
        setEditing(editDraftOf(myAnnouncement))
    }
    const cancel = () => {
        if (!myAnnouncement?.postId || isCanceling) return
        cancelAnnouncement(myAnnouncement.postId)
    }
    const title = isAdd
        ? '공고 추가하기'
        : editing
          ? '공고 수정하기'
          : '나의 공고'
    return (
        <BottomSheet
            initialExposure={75}
            initialSnapPoint={openRequests && !isAdd ? 1 : 0}>
            <div className="flex w-full flex-1 flex-col items-center justify-baseline gap-27 bg-gradient-to-b from-white to-[#FED9CB] pb-24">
                {/* 제목 줄은 위에 붙여 둔다. 내용이 길어 스크롤해도 어떤 시트인지(추가·수정·나의 공고) 보이게 한다.
                    아래 여백 8 + gap 27 = 예전 제목과 카드 사이 35 */}
                <div className="sticky top-0 z-10 flex w-full justify-center bg-white pt-12 pb-8">
                    {!isAdd && !editing && (
                        <KebabButton
                            className="absolute top-8 right-20"
                            items={[
                                { label: '수정하기', onSelect: startEdit },
                                {
                                    label: '취소하기',
                                    onSelect: () => {
                                        setNotice('')
                                        setConfirmCancel(true)
                                    }
                                }
                            ]}
                        />
                    )}
                    <h2
                        className={`text-body1-semibold ${
                            isAdd ? 'text-gray-5' : 'text-primary-700'
                        }`}>
                        {title}
                    </h2>
                </div>
                {/* isolate: 입력 카드의 z-10000이 위에 붙은 제목 줄을 덮지 않게 이 안에서만 쌓는다 */}
                <div className="isolate flex w-280 flex-col gap-12">
                    {isAdd ? (
                        <>
                            <AddAnnouncementCard
                                announcementAddData={announcementAddData}
                                setAnnouncementAddData={setAnnouncementAddData}
                            />
                            <AddAnnouncementButton
                                announcementAddData={announcementAddData}
                                onAlreadyOpen={setAlreadyOpen}
                            />
                        </>
                    ) : editing && myAnnouncement ? (
                        <>
                            <AddAnnouncementCard
                                key={`edit-${myAnnouncement.postId}-${myAnnouncement.version ?? 0}`}
                                announcementAddData={editing}
                                keepMeetingAt={
                                    editDraftOf(myAnnouncement).meetingAt
                                }
                                setAnnouncementAddData={setEditing}
                            />
                            <EditAnnouncementButton
                                announcement={myAnnouncement}
                                draft={editing}
                                onDone={message => {
                                    setEditing(null)
                                    setNotice(message)
                                    refresh()
                                }}
                                onStale={message => {
                                    setEditing(null)
                                    setNotice(message)
                                    refresh()
                                }}
                                onCancel={() => setEditing(null)}
                            />
                        </>
                    ) : (
                        <>
                            <CloseAnnouncementCard
                                announcement={
                                    myAnnouncement || ({} as PostResponse)
                                }
                            />
                            {myAnnouncement?.approvalRequired && (
                                <JoinRequestList
                                    announcement={myAnnouncement}
                                />
                            )}
                            <CloseAnnouncementButton
                                announcement={myAnnouncement}
                            />
                        </>
                    )}
                    {!isAdd && !editing && alreadyOpen && (
                        <p
                            role="status"
                            className="text-caption-medium text-gray-6 text-center break-keep whitespace-pre-line">
                            {alreadyOpen}
                        </p>
                    )}
                </div>
            </div>
            {/* 취소·수정 결과는 시트 안에 남기지 않고 잠깐 뜨는 토스트로 알린다 */}
            <ActionToast
                message={notice || null}
                onClose={() => setNotice('')}
            />
            <AnnouncementConfirm
                open={confirmCancel}
                id="cancel-announcement-modal"
                title="공고를 취소할까요?"
                description={
                    joined > 0
                        ? `참여한 친구 ${joined}명에게 취소 알림이 가요.\n취소한 공고는 다시 열 수 없어요.`
                        : '취소한 공고는 다시 열 수 없어요.'
                }
                confirmText="공고 취소하기"
                pendingText="취소하는 중…"
                cancelText="그대로 두기"
                pending={isCanceling}
                onConfirm={cancel}
                onClose={() => setConfirmCancel(false)}
            />
        </BottomSheet>
    )
}
