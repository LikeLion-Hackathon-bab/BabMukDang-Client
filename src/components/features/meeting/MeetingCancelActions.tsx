import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { BaseModal, type BaseModalChildrenProps } from '@/components/modals'
import {
    cancelMeeting,
    leaveMeeting,
    type MeetingCancelOutcome,
    type MeetingResponse
} from '@/apis/meeting'
import { apiErrorOf } from '@/lib/serverCopy'

type Action = 'cancel' | 'leave'

const COPY: Record<
    Action,
    {
        button: string
        title: string
        body: string
        keep: string
        pending: string
    }
> = {
    cancel: {
        button: '약속 취소하기',
        title: '약속을 취소할까요?',
        body: '함께하는 친구에게 취소 알림이 가요. 취소한 약속은 되돌릴 수 없어요.',
        keep: '그대로 두기',
        pending: '취소하는 중…'
    },
    leave: {
        button: '약속에서 빠지기',
        title: '약속에서 빠질까요?',
        body: '남은 친구에게 알림이 가요. 빠지면 이 약속에 다시 들어올 수 없어요. 모두 빠지면 약속이 취소돼요.',
        keep: '그대로 두기',
        pending: '빠지는 중…'
    }
}

// 서버(#331) 거절 사유는 이미 화면 문구(해요체)다. 403·404·409만 그대로 보이고 나머지는 기본 문구.
const SHOWN_STATUS = [403, 404, 409]

// 밥약 상세 아래 버튼(약속 취소 / 약속에서 빠지기)과 확인 창. 서버가 준 canCancel·canLeave로만 보인다.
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
                ? cancelMeeting(meeting)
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
                        ? '약속을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                        : '약속에서 빠지지 못했어요. 잠시 후 다시 시도해 주세요.')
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
                        setOpen(action)
                    }}
                    className="text-body1-medium text-gray-6 min-h-44 px-12 underline-offset-4 hover:underline disabled:opacity-60">
                    {COPY[action].button}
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
                    copy={COPY[shown]}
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
    copy
}: BaseModalChildrenProps & {
    onConfirm: () => void
    pending: boolean
    copy: (typeof COPY)[Action]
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
