import { useState } from 'react'

import { ReportSheet, type ReportTarget } from './ReportSheet'
import { REPORT_DONE_MESSAGE } from '@/lib/reportCopy'
import { useNoticeStore } from '@/store/noticeStore'

// 신고 시트를 여는 함수와 시트 자리를 같이 준다. 접수되면 안내 토스트를 띄운다.
// notify 를 주면 그쪽으로 안내한다(댓글 화면처럼 아래 입력칸이 토스트를 가리는 곳).
export function useReportFlow(notify?: (message: string) => void) {
    const [target, setTarget] = useState<ReportTarget | null>(null)
    const show = useNoticeStore(state => state.show)
    const ui = target ? (
        <ReportSheet
            key={`${target.type}-${target.id}`}
            target={target}
            onClose={() => setTarget(null)}
            onReported={() => (notify ?? show)(REPORT_DONE_MESSAGE)}
        />
    ) : null
    return { openReport: setTarget, reportUi: ui }
}
