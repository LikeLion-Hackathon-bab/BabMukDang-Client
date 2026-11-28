import {
    ChallengeIcon,
    CommentIcon,
    CouponIcon,
    HeartIcon,
    InviteIcon,
    MatchingIcon,
    PeopleIcon,
    TimeIcon
} from '@/assets/icons'
import { COLORS } from '@/constants/colors'

import { notificationKind } from './notificationKinds'

// 25px 원 안의 아이콘. 읽지 않은 카드(연주황 배경)에서는 흰 원, 읽은 카드(흰 배경)에서는 연주황 원.
// 시안 알림 카드의 MatchingIcon(자체 원 포함)과 같은 크기·색을 맞춘다.
export function NotificationKindIcon({
    type,
    read
}: {
    type: string
    read: boolean
}) {
    const { icon } = notificationKind(type)
    const circle = read ? COLORS.primary100 : COLORS.white
    if (icon === 'matching')
        return (
            <MatchingIcon
                aria-hidden
                bgcolor={circle}
                strokecolor={COLORS.primaryMain}
                className="shrink-0"
            />
        )
    const glyph = {
        invite: (
            <InviteIcon
                width={15}
                height={15}
            />
        ),
        heart: (
            <HeartIcon
                width={15}
                height={15}
                strokecolor={COLORS.primaryMain}
                fillcolor={COLORS.primaryMain}
            />
        ),
        comment: (
            <CommentIcon
                width={15}
                height={15}
                strokecolor={COLORS.primaryMain}
            />
        ),
        people: (
            <PeopleIcon
                width={15}
                height={15}
                strokecolor={COLORS.primaryMain}
            />
        ),
        time: (
            <TimeIcon
                width={15}
                height={15}
                strokecolor={COLORS.primaryMain}
            />
        ),
        challenge: (
            <ChallengeIcon
                width={17}
                height={17}
                strokecolor={COLORS.primaryMain}
                bgcolor={COLORS.primaryMain}
                fillcolor={COLORS.white}
            />
        ),
        coupon: (
            <CouponIcon
                width={17}
                height={11}
            />
        )
    }[icon]
    return (
        <span
            aria-hidden
            className="flex h-25 w-25 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: circle }}>
            {glyph}
        </span>
    )
}
