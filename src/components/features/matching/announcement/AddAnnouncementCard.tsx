import { Post } from '@/apis/dto'
import { DownIcon, UpIcon } from '@/assets/icons'
import { useRef, useState } from 'react'
import { ANNOUNCEMENT_MESSAGE_MAX } from './announcementRules'
import { UNLIMITED_TARGET_COUNT, isUnlimitedTargetCount } from './targetCount'

export function AddAnnouncementCard({
    announcementAddData,
    setAnnouncementAddData
}: {
    announcementAddData: Post
    setAnnouncementAddData: (data: Post) => void
}) {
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
                        placeholder={`친구들에게 전할 메시지를 적어보세요\n(${ANNOUNCEMENT_MESSAGE_MAX}자 내)`}
                        className="text-body1-medium block w-full resize-none"
                        style={{
                            color: message ? '#1C1C1C' : '#E4E4E4',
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

            <label className="mb-16 flex w-full flex-col gap-6">
                만날 날짜와 시간
                <input
                    type="datetime-local"
                    className="text-body1-medium"
                    value={announcementAddData.meetingAt}
                    onChange={e =>
                        setAnnouncementAddData({
                            ...announcementAddData,
                            meetingAt: e.target.value
                        })
                    }
                />
            </label>
            {/* 만날 장소 */}
            <div className="mb-16 flex w-full flex-col gap-6">
                <span className="text-body2-medium text-gray-6">만날 장소</span>
                <input
                    value={place}
                    onChange={e => {
                        const val = e.target.value
                        setPlace(val)
                        setAnnouncementAddData({
                            ...announcementAddData,
                            location: val
                        })
                    }}
                    ref={placeRef}
                    aria-label="만날 장소"
                    placeholder="만날 장소"
                    className="rounded-6 text-body1-medium px-12"
                    style={{ height: 36, border: '1px solid #E4E4E4' }}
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
                                background: '#F4F5F7',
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
                        className={`rounded-6 text-body2-medium flex h-32 w-full items-center justify-center ${unlimited ? 'bg-primary-200 text-primary-700' : ''}`}
                        style={{
                            background: unlimited ? undefined : '#F4F5F7'
                        }}>
                        제한 없음
                    </button>
                </div>
            </div>
        </div>
    )
}
