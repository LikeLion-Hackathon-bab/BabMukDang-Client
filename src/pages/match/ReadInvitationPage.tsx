import { InvitationCard } from '@/components'
import { CardBobGraphic } from '@/assets/graphics'
import { useHeader } from '@/hooks'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
    useAcceptInvitation,
    useGetInvitations,
    useRejectInvitation
} from '@/query/invitationQuery'

export function ReadInvitationPage() {
    const { setTitle, resetHeader } = useHeader()
    const { invitationId } = useParams()
    const [error, setError] = useState('')
    const navigate = useNavigate()
    // 단건 조회 API가 없어 받은 초대장 목록에서 찾는다.
    const { data: invitations, isLoading } = useGetInvitations()
    const invitation = invitations?.data?.find(
        item => item.invitationId === Number(invitationId)
    )
    const { mutate: acceptInvitation } = useAcceptInvitation({
        onSuccess: () => {
            navigate('/noti')
        },
        onError: () => setError('처리하지 못했어요. 다시 시도해 주세요.')
    })
    const { mutate: rejectInvitation } = useRejectInvitation({
        onSuccess: () => {
            navigate('/matching')
        },
        onError: () => setError('처리하지 못했어요. 다시 시도해 주세요.')
    })
    useEffect(() => {
        setTitle('초대장')
        return () => {
            resetHeader()
        }
    }, [])
    return (
        <div className="flex h-full w-full flex-col justify-center gap-18">
            {error && <p role="alert">{error}</p>}
            {!isLoading && !invitation && (
                <p role="alert">초대장을 찾을 수 없어요.</p>
            )}
            <InvitationCard
                Graphic={<CardBobGraphic />}
                editText={invitation?.message ?? ''}
                bgColor="bg-gradient-to-b to-[#FF5E27] from-[#FFA484]"
                from={invitation?.inviterName ?? ''}
            />
            <div className="flex flex-row gap-10">
                <AcceptButton
                    text="수락하기"
                    onClick={() => {
                        acceptInvitation(Number(invitationId))
                    }}
                />
                <RejectButton
                    text="거절하기"
                    onClick={() => {
                        rejectInvitation(Number(invitationId))
                    }}
                />
            </div>
        </div>
    )
}

const AcceptButton = ({
    text,
    onClick
}: {
    text: string
    onClick: () => void
}) => {
    return (
        <button
            className={`rounded-12 bg-primary-100 flex w-full items-center justify-center py-14`}
            onClick={onClick}>
            <span className="text-title2-semibold text-primary-500">
                {text}
            </span>
        </button>
    )
}

const RejectButton = ({
    text,
    onClick
}: {
    text: string
    onClick: () => void
}) => {
    return (
        <button
            className={`rounded-12 bg-gray-2 flex w-full items-center justify-center py-14`}
            onClick={onClick}>
            <span className="text-title2-semibold text-gray-4">{text}</span>
        </button>
    )
}
