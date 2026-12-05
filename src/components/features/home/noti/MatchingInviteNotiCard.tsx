import { MatchingIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { pressable } from '@/lib/pressable'

interface MatchingInviteNoti {
    id: number
    type: 'invitation' | 'announcement'
    title: string
    time: string
    message: string
    period: string
    imageUrl?: string
}

export function MatchingInviteNotiCard({
    noti,
    onClick
}: {
    noti: MatchingInviteNoti
    onClick: () => void
}) {
    return (
        <div
            className="flex w-full cursor-pointer flex-col gap-10 px-20 py-16"
            {...pressable(onClick)}>
            <div className="flex w-full flex-row items-center justify-between">
                <div className="flex flex-row items-center gap-8">
                    <MatchingIcon
                        bgcolor={COLORS.primary100}
                        strokecolor={COLORS.primaryMain}
                    />
                    <span className="text-body1-semibold text-gray-7">
                        {noti.title}
                    </span>
                </div>
                <span className="text-caption-medium text-gray-5">
                    {noti.time}
                </span>
            </div>
            <span className="text-caption-medium text-gray-5 w-full">
                {noti.message}
            </span>
        </div>
    )
}
