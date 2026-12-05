import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import type { MeetingResponse } from '@/apis/meeting'
import { checkPickedFile, checkPickedImageReadable } from '@/apis/upload'
import { useFriendMeals } from '@/query/friendsQuery'
import { useArticleStore, useAuthStore } from '@/store'
import { draftFromMeeting } from './meetingPostDraft'

// 함께 먹은 밥약 → 같이 먹은 밥 인증 올리기(D-01). 거래 완료 뒤 후기, 방문 뒤 리뷰로 잇는 흐름과 같다.
// 사진을 고르면 + 버튼과 같은 올리기 화면으로 가고, 친구 태그·끼니·식당을 미리 채운다.
// capture 를 두지 않아 휴대폰은 사진 보관함과 카메라를 함께 보여 준다.
export function MeetingPostButton({ meeting }: { meeting: MeetingResponse }) {
    const navigate = useNavigate()
    const { setImage, setMethod, setDraft } = useArticleStore()
    const { userId } = useAuthStore()
    const { data: friendMeals, refetch } = useFriendMeals()
    const inputRef = useRef<HTMLInputElement>(null)
    const [error, setError] = useState('')
    // 사진을 확인하고 친구 목록을 받는 동안은 다시 누르지 못하게 한다
    const [busy, setBusy] = useState(false)

    const open = () => {
        const input = inputRef.current
        if (!input || busy) return
        // 같은 사진을 다시 골라도 change 가 일어나도록 비운다
        input.value = ''
        input.click()
    }

    const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || busy) return
        setError('')
        setBusy(true)
        try {
            checkPickedFile(file)
            await checkPickedImageReadable(file)
        } catch (err) {
            setError((err as Error).message)
            setBusy(false)
            return
        }
        // 친구 목록을 아직 못 받았으면 한 번 받아 본다. 실패해도 태그만 비운 채 간다
        const list =
            friendMeals?.data ??
            (await refetch().then(
                r => r.data?.data,
                () => undefined
            )) ??
            []
        const friendIds = list.map(f => f.memberId).filter(id => id > 0)
        setDraft(
            draftFromMeeting(meeting, userId ? Number(userId) : null, friendIds)
        )
        setMethod('ALBUM')
        setImage(file)
        setBusy(false)
        navigate('/upload')
    }

    return (
        <div className="flex flex-col gap-6">
            <button
                type="button"
                onClick={open}
                disabled={busy}
                aria-busy={busy}
                className="text-body1-semibold bg-primary-main min-h-48 w-full rounded-full text-white disabled:opacity-60">
                {busy ? '올릴 준비 중…' : '같이 먹은 밥 인증 올리기'}
            </button>
            <p className="text-caption-medium text-gray-6 break-keep">
                함께한 친구 태그와 식당을 미리 채워 둘게요.
            </p>
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700 break-keep">
                    {error}
                </p>
            )}
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                hidden
                data-testid="meeting-post-input"
                onChange={onChange}
            />
        </div>
    )
}
