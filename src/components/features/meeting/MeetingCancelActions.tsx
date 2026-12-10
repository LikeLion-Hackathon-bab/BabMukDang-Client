import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { BaseModal, type BaseModalChildrenProps } from '@/components/modals'
import {
    cancelMeeting,
    leaveMeeting,
    MEETING_CANCEL_NOTES,
    type MeetingCancelNote,
    type MeetingCancelOutcome,
    type MeetingResponse
} from '@/apis/meeting'
import { apiErrorOf } from '@/lib/serverCopy'

import { cancelCopy, type Action, type Copy } from './meetingCancelCopy'

// 서버(#331) 거절 사유는 이미 화면 문구(해요체)다. 403·404·409만 그대로 보이고 나머지는 기본 문구.
const SHOWN_STATUS = [403, 404, 409]

// 밥약 상세 아래 버튼(밥약 취소 / 밥약에서 빠지기)과 확인 창. 서버가 준 canCancel·canLeave로만 보인다.
export function MeetingCancelActions({
    meeting,
    onDone
}: {
    meeting: MeetingResponse
    onDone: (outcome: MeetingCancelOutcome) => void
}) {
    const queryClient = useQueryClient()
    const [open, setOpen] = useState<Action | null>(null)
    const [error, setError] = useState('')
    // 취소 이유(선택). 알림에 함께 간다
    const [note, setNote] = useState<MeetingCancelNote | null>(null)
    // 확인 창을 닫아도 마지막 동작의 문구가 남아 닫히는 동안 글자가 바뀌지 않게 한다
    const last = useRef<Action>('cancel')
    // 응답 전에 뒤로 가면(화면이 내려가면) 결과 안내를 다른 밥약 화면에 보이지 않는다
    const mounted = useRef(true)
    useEffect(() => {
        mounted.current = true
        return () => {
            mounted.current = false
        }
    }, [])
    // 아주 빠른 두 번 누름도 요청 한 번(isPending 은 다음 틱에 바뀐다)
    const sending = useRef(false)
    const mutation = useMutation({
        mutationFn: (action: Action) =>
            action === 'cancel'
                ? cancelMeeting(meeting, note ?? undefined)
                : leaveMeeting(meeting),
        onSettled: () => {
            sending.current = false
        },
        onSuccess: outcome => {
            setOpen(null)
            setError('')
            // 다시 불러오기가 실패해도 버튼이 남지 않게 상세를 먼저 취소됨으로 바꿔 둔다
            if (outcome !== 'LEFT')
                queryClient.setQueriesData<MeetingResponse>(
                    { queryKey: ['meeting-detail'] },
                    old =>
                        old &&
                        old.id === meeting.id &&
                        old.detailPath === meeting.detailPath
                            ? {
                                  ...old,
                                  status: 'CANCELLED',
                                  isCompleted: true,
                                  canCancel: false,
                                  canLeave: false
                              }
                            : old
                )
            queryClient.invalidateQueries({ queryKey: ['meetings'] })
            queryClient.invalidateQueries({ queryKey: ['meeting-detail'] })
            if (mounted.current) onDone(outcome)
        },
        onError: (e, action) => {
            setOpen(null)
            const { status, message } = apiErrorOf(e)
            setError(
                (status && SHOWN_STATUS.includes(status) && message) ||
                    (action === 'cancel'
                        ? '밥약을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                        : '밥약에서 빠지지 못했어요. 잠시 후 다시 시도해 주세요.')
            )
            // 상태가 바뀌었을 수 있으니(다른 사람이 먼저 취소 등) 다시 불러온다
            queryClient.invalidateQueries({ queryKey: ['meeting-detail'] })
        }
    })
    const actions: Action[] = []
    if (meeting.canCancel) actions.push('cancel')
    if (meeting.canLeave) actions.push('leave')
    if (actions.length === 0 && !error) return null
    const shown = open ?? last.current
    return (
        <div className="flex flex-col items-center gap-8">
            {actions.map(action => (
                <button
                    key={action}
                    type="button"
                    aria-haspopup="dialog"
                    disabled={mutation.isPending}
                    onClick={() => {
                        last.current = action
                        setError('')
                        setNote(null)
                        setOpen(action)
                    }}
                    className="text-body1-medium text-gray-6 min-h-44 px-12 underline-offset-4 hover:underline disabled:opacity-60">
                    {cancelCopy(action, meeting.participants.length).button}
                </button>
            ))}
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700 text-center break-keep">
                    {error}
                </p>
            )}
            <BaseModal
                open={open !== null}
                id="meeting-cancel-modal"
                onClose={() => setOpen(null)}>
                <ConfirmContent
                    copy={cancelCopy(shown, meeting.participants.length)}
                    note={shown === 'cancel' ? note : undefined}
                    onNote={setNote}
                    pending={mutation.isPending}
                    onConfirm={() => {
                        if (sending.current) return
                        sending.current = true
                        mutation.mutate(shown)
                    }}
                />
            </BaseModal>
        </div>
    )
}

function ConfirmContent({
    titleId,
    onClose,
    onConfirm,
    pending,
    copy,
    note,
    onNote
}: BaseModalChildrenProps & {
    onConfirm: () => void
    pending: boolean
    copy: Copy
    // 취소일 때만 이유 고르기를 보인다(undefined 면 숨김)
    note?: MeetingCancelNote | null
    onNote: (note: MeetingCancelNote | null) => void
}) {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto flex w-full max-w-400 flex-col items-center gap-20 bg-white px-20 py-24">
            <div className="flex flex-col items-center gap-8">
                <span
                    id={titleId}
                    className="text-title2-bold text-center text-black">
                    {copy.title}
                </span>
                <span className="text-body2-semibold text-gray-6 text-center break-keep">
                    {copy.body}
                </span>
            </div>
            {note !== undefined && (
                <fieldset className="flex w-full flex-col gap-8">
                    <legend className="text-caption-medium text-gray-6 mb-8 text-center">
                        이유를 고르면 알림에 함께 보여요 (선택)
                    </legend>
                    <div className="flex flex-wrap justify-center gap-6">
                        {MEETING_CANCEL_NOTES.map(n => (
                            <button
                                key={n.code}
                                type="button"
                                aria-pressed={note === n.code}
                                onClick={() =>
                                    onNote(note === n.code ? null : n.code)
                                }
                                className={`text-body2-semibold relative rounded-full border px-12 py-8 before:absolute before:inset-x-0 before:-inset-y-3 before:content-[''] ${
                                    note === n.code
                                        ? 'border-primary-500 bg-primary-100 text-primary-700'
                                        : 'border-gray-3 text-gray-7 bg-white'
                                }`}>
                                {n.label}
                            </button>
                        ))}
                    </div>
                </fieldset>
            )}
            <div className="flex w-full gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 flex-1 rounded-full">
                    {copy.keep}
                </button>
                <button
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                    className="bg-gray-7 text-body1-semibold min-h-44 flex-1 rounded-full text-white disabled:opacity-60">
                    {pending ? copy.pending : copy.button}
                </button>
            </div>
        </div>
    )
}
