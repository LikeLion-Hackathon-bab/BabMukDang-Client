import { useId, useState } from 'react'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, BellOff } from 'lucide-react'
import type { PostResponse } from '@/apis/dto'
import { useToggleSeatAlert } from '@/query'
import { springReasonCopy } from '@/lib/serverCopy'
import { SEAT_ALERT_HINT, seatAlertAfterError } from './seatAlert'

// E2E-12 빈자리 알림. 꽉 찬 남의 공고에서 켜 두면 다시 모집할 때 알림이 온다(자동 참여는 없음).
// 누르면 바로 바뀐 모양을 보여 주고(낙관적 갱신), 실패하면 되돌린다.
export function SeatAlertToggle({
    announcement
}: {
    announcement: PostResponse
}) {
    const cache = useQueryClient()
    const [on, setOn] = useState(Boolean(announcement.subscribedByMe))
    const [notice, setNotice] = useState('')
    const { mutate, isPending } = useToggleSeatAlert(
        nextOn => {
            setNotice(
                nextOn
                    ? '빈자리가 생기면 알려 드릴게요.'
                    : '빈자리 알림을 껐어요.'
            )
            cache.invalidateQueries({ queryKey: ['announcements'] })
        },
        (error, wantOn) => {
            const finalOn = seatAlertAfterError(error, wantOn)
            setOn(finalOn)
            setNotice(
                finalOn === wantOn
                    ? '빈자리가 생기면 알려 드릴게요.'
                    : springReasonCopy(error) ||
                          (wantOn
                              ? '빈자리 알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.'
                              : '빈자리 알림을 끄지 못했어요. 잠시 후 다시 시도해 주세요.')
            )
        }
    )
    const Icon = on ? Bell : BellOff
    const hintId = useId()
    return (
        <div className="flex flex-col items-center gap-4">
            <button
                type="button"
                aria-pressed={on}
                aria-disabled={isPending}
                aria-describedby={hintId}
                onClick={() => {
                    if (isPending) return
                    const next = !on
                    setOn(next)
                    setNotice('')
                    mutate({ postId: announcement.postId, on: next })
                }}
                className={`text-body2-semibold flex min-h-44 items-center justify-center gap-6 rounded-full border px-16 ${
                    on
                        ? 'border-primary-main text-primary-700 bg-white'
                        : 'border-gray-3 text-gray-6 bg-white'
                } aria-disabled:opacity-60`}>
                <Icon
                    aria-hidden="true"
                    className="size-16"
                />
                {/* 이름은 그대로 두고 켜짐은 aria-pressed 로 알린다(토글 버튼 이름을 바꾸지 않음) */}
                빈자리 알림 받기
            </button>
            {/* 언제 알림이 오는지 미리 적는다. 대기실에서 한 명만 빠질 때는 오지 않는다 */}
            <p
                id={hintId}
                className="text-caption-regular text-gray-6 text-center">
                {SEAT_ALERT_HINT}
            </p>
            {/* 켬·끔 결과는 버튼 아래에 남기지 않고 잠깐 뜨는 토스트로 알린다 */}
            <ActionToast
                message={notice || null}
                onClose={() => setNotice('')}
            />
        </div>
    )
}
