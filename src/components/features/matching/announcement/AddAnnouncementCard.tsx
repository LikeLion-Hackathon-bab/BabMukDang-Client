import { Post } from '@/apis/dto'
import { DownIcon, UpIcon } from '@/assets/icons'
import { useEffect, useRef, useState } from 'react'
import { ANNOUNCEMENT_MESSAGE_MAX } from './announcementRules'
import { UNLIMITED_TARGET_COUNT, isUnlimitedTargetCount } from './targetCount'
import { MeetingTimeSelect } from './MeetingTimeSelect'
import { COLORS } from '@/constants/colors'

export function AddAnnouncementCard({
    announcementAddData,
    setAnnouncementAddData,
    keepMeetingAt
}: {
    announcementAddData: Post
    setAnnouncementAddData: (data: Post) => void
    // 수정 화면에서 지금 공고의 시간. 고치지 않으면 그대로 둔다
    keepMeetingAt?: string
}) {
    // 승인 후 참여(E2E-12)는 올릴 때만 고른다. 수정 화면(keepMeetingAt 있음)에서는 바꾸지 않는다
    const editing = keepMeetingAt !== undefined
    const approval = Boolean(announcementAddData.approvalRequired)
    const [message, setMessage] = useState(announcementAddData.message)
    const [place, setPlace] = useState(announcementAddData.location)
    const [participants, setParticipants] = useState<number>(
        isUnlimitedTargetCount(announcementAddData.targetCount)
            ? 2
            : announcementAddData.targetCount
    )
    const [unlimited, setUnlimited] = useState<boolean>(
        isUnlimitedTargetCount(announcementAddData.targetCount)
    )
    const toggleUnlimited = () => {
        const next = !unlimited
        setUnlimited(next)
        setAnnouncementAddData({
            ...announcementAddData,
            targetCount: next ? UNLIMITED_TARGET_COUNT : participants
        })
    }
    const placeRef = useRef<HTMLInputElement>(null)
    const messageRef = useRef<HTMLTextAreaElement>(null)
    // 수정하기를 누르면 ⋮ 메뉴가 사라지므로 첫 입력 칸으로 초점을 옮긴다
    useEffect(() => {
        if (keepMeetingAt !== undefined) messageRef.current?.focus()
    }, [keepMeetingAt])
    const decParticipants = () =>
        setParticipants(prev => {
            const next = prev > 0 ? prev - 1 : 0
            setAnnouncementAddData({
                ...announcementAddData,
                targetCount: next
            })
            return next
        })
    const incParticipants = () =>
        setParticipants(prev => {
            const next = prev + 1
            setAnnouncementAddData({
                ...announcementAddData,
                targetCount: next
            })
            return next
        })
    return (
        <div
            className={`shadow-drop-1 rounded-16 z-10000 min-h-353 w-full bg-white px-16 pt-16 pb-14`}>
            {/* 메시지 */}
            <div className="relative mb-16">
                <div className="rounded-12 border-gray-2 min-h-90 border px-12 py-12">
                    <textarea
                        id="message"
                        aria-label={`친구들에게 전할 메시지 (${ANNOUNCEMENT_MESSAGE_MAX}자 이내)`}
                        aria-describedby="message-count"
                        maxLength={ANNOUNCEMENT_MESSAGE_MAX}
                        value={message}
                        ref={messageRef}
                        onChange={e => {
                            const val = e.target.value
                            setMessage(val)
                            setAnnouncementAddData({
                                ...announcementAddData,
                                message: val
                            })
                        }}
                        placeholder={`친구들에게 전할 메시지를 적어보세요 (${ANNOUNCEMENT_MESSAGE_MAX}자 내)`}
                        className="text-body1-medium text-gray-8 placeholder:text-gray-5 block w-full resize-none break-keep"
                        style={{
                            outline: 'none',
                            border: 'none',
                            background: 'transparent'
                        }}
                        rows={3}
                    />
                </div>
                <span
                    id="message-count"
                    className="text-caption-medium text-gray-5 absolute right-8 bottom-4">
                    {message.length}/{ANNOUNCEMENT_MESSAGE_MAX}자
                </span>
            </div>

            {/* 시간: 오늘/내일 + 오전/오후·시·분(피그마 1614:15163, N-B3) */}
            <div className="mb-16 flex w-full flex-col gap-6">
                <span
                    id="announcement-time-label"
                    className="text-body2-medium text-gray-6">
                    시간
                </span>
                <MeetingTimeSelect
                    keep={keepMeetingAt}
                    labelledBy="announcement-time-label"
                    value={announcementAddData.meetingAt}
                    onChange={meetingAt =>
                        setAnnouncementAddData({
                            ...announcementAddData,
                            meetingAt
                        })
                    }
                />
            </div>
            {/* 만날 장소 */}
            <div className="mb-16 flex w-full flex-col gap-6">
                <span
                    id="announcement-place-label"
                    className="text-body2-medium text-gray-6">
                    만날 장소
                </span>
                <input
                    value={place}
                    autoComplete="off"
                    enterKeyHint="done"
                    onChange={e => {
                        const val = e.target.value
                        setPlace(val)
                        setAnnouncementAddData({
                            ...announcementAddData,
                            location: val
                        })
                    }}
                    ref={placeRef}
                    aria-labelledby="announcement-place-label"
                    className="rounded-6 text-body1-medium border-gray-2 h-36 border px-12"
                />
            </div>

            {/* 인원 수 */}
            <div className="flex w-full flex-col gap-6">
                <span
                    id="announcement-participants-label"
                    className="text-body2-medium text-gray-6">
                    인원 수
                </span>
                <div className="flex items-center gap-8">
                    {/* Stepper */}
                    {!unlimited && (
                        <div
                            role="group"
                            aria-labelledby="announcement-participants-label"
                            className="rounded-6 flex items-center"
                            style={{
                                background: COLORS.gray1,
                                padding: '5px 11px',
                                height: 32,
                                width: 144,
                                gap: 42
                            }}>
                            <button
                                type="button"
                                aria-label="인원 한 명 줄이기"
                                disabled={participants <= 0}
                                onClick={decParticipants}
                                className="text-gray-4 relative before:absolute before:top-1/2 before:left-1/2 before:size-44 before:-translate-1/2 before:content-[''] disabled:opacity-40"
                                style={{ width: 14, height: 14 }}>
                                <DownIcon />
                            </button>
                            <span
                                className="text-body2-medium"
                                aria-live="polite"
                                aria-atomic="true">
                                <span className="sr-only">인원 </span>
                                {participants}
                                <span className="sr-only">명</span>
                            </span>
                            <button
                                type="button"
                                aria-label="인원 한 명 늘리기"
                                onClick={incParticipants}
                                className="text-gray-4 relative before:absolute before:top-1/2 before:left-1/2 before:size-44 before:-translate-1/2 before:content-['']"
                                style={{ width: 14, height: 14 }}>
                                <UpIcon />
                            </button>
                        </div>
                    )}

                    {/* Unlimited */}
                    <button
                        type="button"
                        aria-pressed={unlimited}
                        onClick={toggleUnlimited}
                        // 보이는 높이는 32px 그대로, 누르는 곳만 위아래 6px 넓혀 44px(DS-25, DA3-12)
                        className={`rounded-6 text-body2-medium relative flex h-32 w-full items-center justify-center before:absolute before:inset-x-0 before:-inset-y-6 before:content-[''] ${unlimited ? 'bg-primary-200 text-primary-800' : ''}`}
                        style={{
                            background: unlimited ? undefined : COLORS.gray1
                        }}>
                        제한 없음
                    </button>
                </div>
            </div>

            {!editing && (
                <div className="mt-16 flex w-full items-center justify-between gap-8">
                    <span
                        id="announcement-approval-label"
                        className="text-body2-medium text-gray-6 break-keep">
                        승인 후 참여
                        <span
                            id="announcement-approval-desc"
                            className="text-caption-medium text-gray-5 block">
                            내가 승인한 친구만 들어와요
                        </span>
                    </span>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={approval}
                        aria-labelledby="announcement-approval-label"
                        onClick={() =>
                            setAnnouncementAddData({
                                ...announcementAddData,
                                approvalRequired: !approval
                            })
                        }
                        className={`relative h-28 w-48 shrink-0 rounded-full transition-colors before:absolute before:top-1/2 before:left-1/2 before:size-44 before:-translate-1/2 before:content-[''] ${
                            approval ? 'bg-primary-main' : 'bg-gray-3'
                        }`}>
                        <span
                            aria-hidden="true"
                            className={`absolute top-2 left-2 size-24 rounded-full bg-white transition-transform ${
                                approval ? 'translate-x-20' : ''
                            }`}
                        />
                    </button>
                </div>
            )}
        </div>
    )
}
