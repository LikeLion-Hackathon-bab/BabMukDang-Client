import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import {
    confirmAttendance,
    type AttendanceResult,
    type MeetingResponse
} from '@/apis/meeting'
import { apiErrorOf } from '@/lib/serverCopy'
import { formatAttendanceDeadline } from './meetingTime'
import { MeetingPostButton } from './MeetingPostButton'

// 서버(#345) 거절 사유는 이미 화면 문구(해요체)다. 404·409만 그대로 보인다.
const SHOWN_STATUS = [404, 409]

// 밥약 상세의 참석 확인 칸. 약속 시각부터 24시간 동안 내 참석만 남기고 바꿀 수 있다.
// 확인 안 한 사람은 노쇼로 보이지 않는다(이름 옆에 '참석'만 붙는다).
export function MeetingAttendanceActions({
    meeting
}: {
    meeting: MeetingResponse
}) {
    const queryClient = useQueryClient()
    const [error, setError] = useState('')
    const [saved, setSaved] = useState<AttendanceResult | null>(null)
    const sending = useRef(false)
    const mounted = useRef(true)
    useEffect(() => {
        mounted.current = true
        return () => {
            mounted.current = false
        }
    }, [])
    // 상세가 새로 오면 그 값을 믿는다(저장 직후 잠깐 보인 값은 버림)
    useEffect(() => {
        setSaved(null)
    }, [meeting])
    const mutation = useMutation({
        mutationFn: (attended: boolean) => confirmAttendance(meeting, attended),
        onSettled: () => {
            sending.current = false
        },
        onSuccess: result => {
            if (!mounted.current) return
            setError('')
            setSaved(result)
            // 상세 캐시에 결과를 먼저 넣어 다시 불러오기가 늦거나 실패해도 칸이 되돌아가지 않게 한다.
            // 이름 옆 '참석' 표시는 응답에 내 회원 번호가 없어 다시 불러온 상세로 맞춘다.
            queryClient.setQueriesData<MeetingResponse>(
                { queryKey: ['meeting-detail'] },
                old =>
                    old &&
                    old.id === meeting.id &&
                    old.detailPath === meeting.detailPath
                        ? {
                              ...old,
                              myAttendance: result.myAttendance,
                              completion: result.completion,
                              attendedCount: result.attendedCount
                          }
                        : old
            )
            queryClient.invalidateQueries({ queryKey: ['meetings'] })
            queryClient.invalidateQueries({ queryKey: ['meeting-detail'] })
        },
        onError: e => {
            const { status, message } = apiErrorOf(e)
            if (mounted.current)
                setError(
                    (status && SHOWN_STATUS.includes(status) && message) ||
                        '참석을 남기지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
            queryClient.invalidateQueries({ queryKey: ['meeting-detail'] })
        }
    })

    const completion = saved?.completion ?? meeting.completion
    const mine = saved?.myAttendance ?? meeting.myAttendance ?? null
    const count = saved?.attendedCount ?? meeting.attendedCount ?? 0
    const canConfirm = meeting.canConfirmAttendance === true
    // 옛 서버(값 없음), 아직 시간이 안 된 약속, 취소된 약속은 칸을 내지 않는다
    if (!completion || completion === 'UPCOMING' || completion === 'CANCELLED')
        return null

    const deadline = formatAttendanceDeadline(meeting.attendanceDeadline)
    const total = meeting.participants.length
    let headline = ''
    // 친구들은 완료됐는데 나는 못 갔다고 남긴 경우(D-09): 내 기록처럼 읽히지 않게 나눠 말한다
    const absentFromCompleted = completion === 'COMPLETED' && mine === 'ABSENT'
    if (absentFromCompleted)
        headline =
            '친구들은 함께 먹은 밥약으로 기록됐어요. 나는 못 갔다고 남겼어요.'
    else if (completion === 'COMPLETED')
        headline = '함께 먹은 밥약으로 기록됐어요.'
    else if (completion === 'NOT_COMPLETED')
        headline = '참석 확인이 두 명 이상 모이지 않아 완료되지 않았어요.'
    else headline = '밥약 잘 다녀왔나요? 참석을 남겨 주세요.'

    const send = (attended: boolean) => {
        if (sending.current) return
        sending.current = true
        setError('')
        mutation.mutate(attended)
    }

    return (
        <section
            aria-labelledby="meeting-attendance-title"
            className="rounded-16 shadow-drop-1 flex flex-col gap-12 bg-white p-20">
            <h2
                id="meeting-attendance-title"
                className="text-body1-semibold text-black">
                참석 확인
            </h2>
            <p
                role="status"
                className="text-body2-medium text-gray-7 break-keep">
                {headline}
            </p>
            <p className="text-caption-medium text-gray-6">
                {`참석 확인 ${count}/${total}명`}
                {canConfirm && deadline && ` · ${deadline}까지 남길 수 있어요`}
            </p>
            {canConfirm && (
                <div
                    role="group"
                    aria-label="내 참석"
                    className="flex gap-10">
                    <button
                        type="button"
                        aria-pressed={mine === 'ATTENDED'}
                        // disabled 로 막으면 키보드 초점이 사라진다. 두 번 보내기는 sending 이 막는다
                        aria-disabled={mutation.isPending}
                        onClick={() => send(true)}
                        className={`text-body1-semibold min-h-44 flex-1 rounded-full aria-disabled:opacity-60 ${
                            mine === 'ATTENDED'
                                ? 'bg-primary-main text-white'
                                : 'bg-primary-200 text-gray-7'
                        }`}>
                        참석했어요
                    </button>
                    <button
                        type="button"
                        aria-pressed={mine === 'ABSENT'}
                        aria-disabled={mutation.isPending}
                        onClick={() => send(false)}
                        className={`text-body1-semibold min-h-44 flex-1 rounded-full aria-disabled:opacity-60 ${
                            mine === 'ABSENT'
                                ? 'bg-gray-7 text-white'
                                : 'bg-gray-2 text-gray-7'
                        }`}>
                        못 갔어요
                    </button>
                </div>
            )}
            {!canConfirm && mine && !absentFromCompleted && (
                <p className="text-caption-medium text-gray-6">
                    {mine === 'ATTENDED'
                        ? '나는 참석했다고 남겼어요.'
                        : '나는 못 갔다고 남겼어요.'}
                </p>
            )}
            {canConfirm && mine && (
                <p className="text-caption-medium text-gray-5 break-keep">
                    잘못 눌렀다면 마감 전까지 다시 고를 수 있어요.
                </p>
            )}
            {/* 함께 먹은 밥약은 같이 먹은 밥 인증으로 잇는다(D-01). 못 갔다고 남긴 사람에게는 내지 않는다 */}
            {completion === 'COMPLETED' && mine !== 'ABSENT' && (
                <MeetingPostButton meeting={meeting} />
            )}
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700 break-keep">
                    {error}
                </p>
            )}
        </section>
    )
}
