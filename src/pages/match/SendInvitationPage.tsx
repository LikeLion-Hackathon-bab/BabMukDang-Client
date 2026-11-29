import { pressable } from '@/lib/pressable'
import { InvitationCard } from '@/components'
import {
    CardBobGraphic,
    CardGiftboxGraphic,
    CardMailGraphic,
    CardPlateGraphic
} from '@/assets/graphics'
import React, { useRef, useState } from 'react'
import {
    useLocation,
    useNavigate,
    useParams,
    useSearchParams
} from 'react-router-dom'
import { isAxiosError } from 'axios'
import {
    useSendGroupInvitation,
    useSendInvitation
} from '@/query/invitationQuery'
import { useFriendMeals } from '@/query/friendsQuery'
import { GROUP_INVITEE_MAX, GROUP_INVITEE_MIN } from '@/apis/invitation'
import { useAuthStore } from '@/store'

// 같은 요청을 다시 보내도 같은 그룹이 되게 화면마다 한 번 만든다(Idempotency-Key)
function newKey() {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// /send-group-invitation?to=3,5,8 의 받는 친구 id. 중복·잘못된 값은 뺀다.
export function parseGroupTargets(raw: string | null): number[] {
    if (!raw) return []
    return [
        ...new Set(
            raw
                .split(',')
                .map(Number)
                .filter(n => Number.isInteger(n) && n > 0)
        )
    ]
}

// Spring InvitationRequest @Size(max=100)
export const INVITATION_MESSAGE_MAX = 100

// 실패 원인별 안내(15번 검증 결함 3). retry=false 면 다시 눌러도 같은 결과라 버튼을 막는다.
export function describeSendFailure(error: unknown): {
    message: string
    retry: boolean
} {
    const status = isAxiosError(error) ? error.response?.status : undefined
    const code = isAxiosError(error)
        ? (error.response?.data as { code?: string } | undefined)?.code
        : undefined
    // 취소하고 다시 보내기를 되풀이하면 막힌다(TimeToEat #344)
    if (status === 429)
        return {
            message: '같은 친구에게는 하루에 5번까지 초대할 수 있어요.',
            retry: false
        }
    if (code === 'INVITATION_GROUP_SIZE')
        return {
            message: `그룹 초대는 친구 ${GROUP_INVITEE_MIN}~${GROUP_INVITEE_MAX}명에게 보낼 수 있어요.`,
            retry: false
        }
    if (code === 'INVITATION_NOT_FRIEND')
        return {
            message: '친구에게만 초대장을 보낼 수 있어요.',
            retry: false
        }
    if (status === 409)
        return {
            message: '이미 이 친구에게 보낸 초대장이 있어요.',
            retry: false
        }
    if (status === 404)
        return {
            message: '친구를 찾을 수 없어요. 친구 목록에서 다시 골라 주세요.',
            retry: false
        }
    // 친구를 끊었거나 친구가 아닌 회원(TimeToEat#324)
    const code = isAxiosError(error)
        ? (error.response?.data as { code?: string } | undefined)?.code
        : undefined
    if (code === 'INVITATION_NOT_FRIEND')
        return {
            message:
                '친구에게만 초대장을 보낼 수 있어요. 친구 목록에서 다시 골라 주세요.',
            retry: false
        }
    if (status === 400)
        return {
            message: `초대장을 보낼 수 없어요. 문구(1~${INVITATION_MESSAGE_MAX}자)와 받는 친구를 확인해 주세요.`,
            retry: true
        }
    return {
        message: '초대장을 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
        retry: true
    }
}

export function SendInvitationPage() {
    const cardList = [
        {
            graphic: <CardBobGraphic />,
            bgColor: 'bg-gradient-to-b to-[#FF5E27] from-[#FFA484]'
        },
        { graphic: <CardPlateGraphic />, bgColor: 'bg-[#458DFF]' },
        { graphic: <CardGiftboxGraphic />, bgColor: 'bg-[#FFBF48]' },
        { graphic: <CardMailGraphic />, bgColor: 'bg-[#AD50FF]' }
    ]

    const [selectedCard, setSelectedCard] = useState<number>(0)
    const [editText, setEditText] = useState<string>('같이 밥 먹을래?')
    const [isEditing, setIsEditing] = useState<boolean>(false)
    const [notice, setNotice] = useState('')
    const [blocked, setBlocked] = useState(false)
    const { userId } = useParams()
    const inviteeId = Number(userId)
    // 그룹 초대(TimeToEat #399): /send-group-invitation?to=3,5
    const isGroup = useLocation().pathname === '/send-group-invitation'
    const [params] = useSearchParams()
    const groupTargets = isGroup ? parseGroupTargets(params.get('to')) : []
    const friends = useFriendMeals()
    const names = groupTargets.map(
        id =>
            friends.data?.data?.find(f => f.memberId === id)?.userName ?? '친구'
    )
    const groupKey = useRef(newKey())
    const groupSend = useSendGroupInvitation()
    const myId = useAuthStore(state => state.userId)
    // 받는 사람이 보게 될 모습 그대로 보낸 사람 이름을 보인다(20번 BV5)
    const myName = useAuthStore(state => state.username)
    // 보내기 전에 알 수 있는 실패는 버튼을 막고 바로 알려 준다
    const precheck = isGroup
        ? groupTargets.length < GROUP_INVITEE_MIN ||
          groupTargets.length > GROUP_INVITEE_MAX
            ? `그룹 초대는 친구 ${GROUP_INVITEE_MIN}~${GROUP_INVITEE_MAX}명을 골라 보낼 수 있어요.`
            : myId && groupTargets.includes(Number(myId))
              ? '나에게는 초대장을 보낼 수 없어요.'
              : ''
        : !Number.isFinite(inviteeId) || inviteeId <= 0
          ? '시연용 친구에게는 초대장을 보낼 수 없어요.'
          : myId && Number(myId) === inviteeId
            ? '나에게는 초대장을 보낼 수 없어요.'
            : ''
    const trimmed = editText.trim()
    const single = useSendInvitation({
        onSuccess: () =>
            setNotice(
                '초대장을 보냈어요. 친구가 수락하면 알림에서 대기실을 열 수 있어요.'
            ),
        onError: () => undefined
    })
    const sendInvitation = single.mutate
    const isPending = isGroup ? groupSend.isPending : single.isPending
    const isSuccess = isGroup ? groupSend.isSuccess : single.isSuccess
    const sentGroupId = groupSend.data?.data?.groupId
    // 같은 프레임 안의 두 번째 클릭은 isPending 이 반영되기 전에 들어오므로 ref 로 막는다(F40, 15번 검증 결함 1).
    // 성공하면 버튼이 '알림 확인하기'로 바뀌므로 잠금은 실패했을 때만 푼다.
    const sendingRef = useRef(false)
    const handleSendInvitation = () => {
        if (sendingRef.current || isPending || isSuccess || blocked) return
        if (precheck || !trimmed) return
        sendingRef.current = true
        setNotice('')
        const onError = (error: unknown) => {
            const failure = describeSendFailure(error)
            setNotice(failure.message)
            if (failure.retry) sendingRef.current = false
            else setBlocked(true)
        }
        if (isGroup) {
            groupSend.mutate(
                {
                    inviteeIds: groupTargets,
                    message: trimmed,
                    key: groupKey.current
                },
                {
                    onSuccess: () =>
                        setNotice(
                            '그룹 초대장을 보냈어요. 친구들이 답하면 그룹 화면에서 확정할 수 있어요.'
                        ),
                    onError
                }
            )
            return
        }
        sendInvitation(
            { inviteeId: { id: inviteeId }, message: trimmed },
            {
                onError
            }
        )
    }
    const navigate = useNavigate()
    return (
        <div
            className={`flex h-full w-full flex-col justify-between gap-20 overflow-y-auto pt-20`}>
            {/* 보이는 제목이 없는 화면이라 화면낭독기용 제목을 둔다(A5) */}
            <h1 className="sr-only">
                {isGroup ? '그룹 초대장 보내기' : '초대장 보내기'}
            </h1>
            {isGroup && groupTargets.length > 0 && (
                <p className="text-body2-semibold text-gray-7 break-keep">
                    받는 친구 {groupTargets.length}명: {names.join(', ')}
                </p>
            )}
            {/* 카드 리스트 */}
            <div className="flex flex-row items-center justify-between gap-10">
                {cardList.map(
                    (card, index) =>
                        selectedCard !== index && (
                            <CardItem
                                key={index}
                                {...card}
                                label={`초대장 디자인 ${index + 1}로 바꾸기`}
                                onClick={() => setSelectedCard(index)}
                            />
                        )
                )}
            </div>
            {/* 초대장 카드 */}
            <InvitationCard
                Graphic={cardList[selectedCard].graphic}
                bgColor={cardList[selectedCard].bgColor}
                from={myName || '나'}
                showEditButton={true}
                isEditing={isEditing}
                editText={editText}
                setEditText={setEditText}
                setIsEditing={setIsEditing}
                maxLength={INVITATION_MESSAGE_MAX}
            />
            {/* 보내기 버튼: 안내 문구가 늘어도 버튼이 화면 밖·하단 내비 뒤로 밀리지 않게 아래에 붙인다(15번 검증 결함 2) */}
            <div className="bg-gray-1 sticky bottom-0 flex flex-col gap-8 pt-8 pb-20">
                {(notice || precheck || !trimmed) && (
                    <p
                        role={isSuccess ? 'status' : 'alert'}
                        className="text-body2-medium text-gray-7 text-center break-keep">
                        {notice ||
                            precheck ||
                            '초대장에 보낼 문구를 입력해 주세요.'}
                    </p>
                )}
                <button
                    type="button"
                    disabled={
                        isPending ||
                        (!isSuccess &&
                            (Boolean(precheck) || !trimmed || blocked))
                    }
                    aria-busy={isPending}
                    className="rounded-12 min-h-44 bg-black p-12 text-white disabled:opacity-50"
                    onClick={
                        isSuccess
                            ? () =>
                                  navigate(
                                      isGroup && sentGroupId
                                          ? `/invitation-group/${sentGroupId}`
                                          : '/noti'
                                  )
                            : handleSendInvitation
                    }>
                    {isSuccess
                        ? isGroup
                            ? '그룹 초대 보기'
                            : '알림 확인하기'
                        : isPending
                          ? '보내는 중…'
                          : isGroup
                            ? `${groupTargets.length}명에게 초대장 보내기`
                            : '초대장 보내기'}
                </button>
            </div>
        </div>
    )
}

const CardItem = ({
    graphic,
    bgColor,
    label,
    onClick
}: {
    graphic: React.ReactNode
    bgColor: string
    label: string
    onClick: () => void
}) => {
    return (
        <div
            {...pressable(onClick, { label })}
            className={`rounded-12 flex aspect-square max-w-111 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden ${bgColor} [&>svg]:max-h-full [&>svg]:max-w-full`}>
            {graphic}
        </div>
    )
}
