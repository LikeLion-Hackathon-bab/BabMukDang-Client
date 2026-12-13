import { useState } from 'react'

import type { MeetingResponse } from '@/apis/meeting'
import { buttonClass } from '@/components/shared/buttonStyle'
import { prefersCalendarLink, saveCalendarFile } from '@/lib/calendarFile'
import {
    canAddToCalendar,
    googleCalendarUrl,
    meetingIcs,
    meetingIcsFileName
} from './meetingCalendar'

// 밥약 상세의 '달력에 넣기'(C-UX13). 확정된 약속만, 지난 약속·취소된 약속에는 내지 않는다.
export function MeetingCalendarButton({
    meeting
}: {
    meeting: MeetingResponse
}) {
    const [status, setStatus] = useState('')
    if (!canAddToCalendar(meeting)) return null
    const googleUrl = googleCalendarUrl(meeting, {
        origin: window.location.origin
    })
    const onClick = async () => {
        const ics = meetingIcs(meeting, { origin: window.location.origin })
        if (!ics) {
            setStatus('약속 시각을 읽지 못해 달력 파일을 만들지 못했어요.')
            return
        }
        const file = new File([ics], meetingIcsFileName(meeting), {
            type: 'text/calendar;charset=utf-8'
        })
        const result = await saveCalendarFile(file)
        if (result === 'downloaded')
            setStatus('달력 파일을 받았어요. 파일을 열면 달력에 들어가요.')
        else if (result === 'shared') setStatus('')
    }
    return (
        <div className="flex flex-col gap-8">
            <button
                type="button"
                onClick={() => void onClick()}
                className={`${buttonClass({ color: 'weak' })} w-full`}>
                달력에 넣기
            </button>
            {prefersCalendarLink() && googleUrl && (
                <a
                    href={googleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-body2-medium text-primary-700 self-center underline underline-offset-2">
                    Google 캘린더에 추가
                </a>
            )}
            <p
                role="status"
                className="text-caption-medium text-gray-6 break-keep">
                {status || '약속 1시간 전에 달력 알림이 울려요.'}
            </p>
        </div>
    )
}
