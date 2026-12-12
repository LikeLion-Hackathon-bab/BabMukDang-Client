import { useState } from 'react'

import type { MeetingResponse } from '@/apis/meeting'
import { buttonClass } from '@/components/shared/buttonStyle'
import {
    canAddToCalendar,
    meetingIcs,
    meetingIcsFileName
} from './meetingCalendar'

// 홈 화면에 올린 앱(standalone)에서는 파일 받기가 막히거나 아무 일도 안 일어날 때가 있다(특히 iOS).
// 그때는 공유 시트로 파일을 넘긴다. 브라우저에서는 바로 받는다: iOS Safari 는 받자마자 '캘린더에 추가'
// 창을 열고, 안드로이드는 받은 파일을 누르면 달력 앱이 연다.
function isStandalone(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean }
    return (
        nav.standalone === true ||
        window.matchMedia?.('(display-mode: standalone)').matches === true
    )
}

function download(file: File) {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    // 바로 지우면 일부 브라우저가 받기 전에 주소를 잃는다
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export async function saveCalendarFile(
    file: File
): Promise<'shared' | 'downloaded' | 'cancelled'> {
    if (
        isStandalone() &&
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [file] })
    ) {
        try {
            await navigator.share({ files: [file], title: file.name })
            return 'shared'
        } catch (e) {
            // 사용자가 공유 시트를 닫은 것. 다른 오류면 파일 받기로 넘어간다
            if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
        }
    }
    download(file)
    return 'downloaded'
}

// 밥약 상세의 '달력에 넣기'(C-UX13). 확정된 약속만, 지난 약속·취소된 약속에는 내지 않는다.
export function MeetingCalendarButton({
    meeting
}: {
    meeting: MeetingResponse
}) {
    const [status, setStatus] = useState('')
    if (!canAddToCalendar(meeting)) return null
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
            <p
                role="status"
                className="text-caption-medium text-gray-6 break-keep">
                {status || '약속 1시간 전에 달력 알림이 울려요.'}
            </p>
        </div>
    )
}
