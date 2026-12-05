import { pressable } from '@/lib/pressable'
import { InvitationCard } from '@/components'
import {
    CardBobGraphic,
    CardGiftboxGraphic,
    CardMailGraphic,
    CardPlateGraphic
} from '@/assets/graphics'
import React, { useEffect, useRef, useState } from 'react'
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
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'
import { GROUP_INVITEE_MAX, GROUP_INVITEE_MIN } from '@/apis/invitation'
import { useAuthStore } from '@/store'
import { useNoticeStore } from '@/store/noticeStore'
import { useQueryClient } from '@tanstack/react-query'

import {
    AFTER_SEND_PATH,
    FROM_MATCHING,
    SENT_SECTION_ID,
    clearInviteDraft,
    peekInviteDraft
} from '@/components/features/matching/invitation/sendFlow'
import { buttonClass } from '@/components/shared/buttonStyle'

// 보낸 뒤 토스트 문구
export function sentNotice(isGroup: boolean, count: number, name?: string) {
    if (isGroup) return `친구 ${count}명에게 초대장을 보냈어요.`
    return name ? `${name}님에게 초대장을 보냈어요.` : '초대장을 보냈어요.'
}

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
    // 친구를 끊었거나 친구가 아닌 회원(TimeToEat#324)
    if (code === 'INVITATION_NOT_FRIEND')
        return {
            message:
                '친구에게만 초대장을 보낼 수 있어요. 친구 목록에서 다시 골라 주세요.',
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
            bgColor: 'bg-gradient-to-b to-[#FF5E27] from-[#FFA484]',
            shade: '#cc3a08'
        },
        // shade: 글자 뒤 진한 색. 흰 글자 대비 #cc3a08 5.0, #2F6FD6 4.8, #A35F00 5.0, #8A2BD9 6.1 (DS-24)
        {
            graphic: <CardPlateGraphic />,
            bgColor: 'bg-[#458DFF]',
            shade: '#2F6FD6'
        },
        {
            graphic: <CardGiftboxGraphic />,
            bgColor: 'bg-[#FFBF48]',
            shade: '#A35F00'
        },
        {
            graphic: <CardMailGraphic />,
            bgColor: 'bg-[#AD50FF]',
            shade: '#8A2BD9'
        }
    ]

    const [selectedCard, setSelectedCard] = useState<number>(0)
    const [isEditing, setIsEditing] = useState<boolean>(false)
    const [notice, setNotice] = useState('')
    const [blocked, setBlocked] = useState(false)
    const { userId } = useParams()
    const inviteeId = Number(userId)
    // 그룹 초대(TimeToEat #399): /send-group-invitation?to=3,5
    const location = useLocation()
    const isGroup = location.pathname === '/send-group-invitation'
    const fromMatching =
        (location.state as { from?: string } | null)?.from ===
            FROM_MATCHING.from && location.key !== 'default'
    // AI 메뉴 추천 → 매칭 > 초대장 탭에서 친구를 골라 왔으면 '오늘 ○○ 어때? 같이 먹자!'로 시작한다.
    // 다른 길(프로필 등)로 열면 쓰지 않는다. 친구를 바꿔 다시 열 수 있게 보낸 뒤에 지운다.
    const [editText, setEditText] = useState<string>(
        () => (fromMatching && peekInviteDraft()) || '같이 밥 먹을래?'
    )
    // 문구를 고쳤으면 나가기 전에 묻는다(DS-16). 디자인 고르기만 한 건 묻지 않는다.
    const initialText = useRef(editText)
    const leaveGuard = useLeaveGuard(
        editText.trim() !== initialText.current.trim()
    )
    const [params] = useSearchParams()
    const groupTargets = isGroup ? parseGroupTargets(params.get('to')) : []
    const friends = useFriendMeals()
    const nameOf = (id: number) =>
        friends.data?.data?.find(f => f.memberId === id)?.userName
    const names = groupTargets.map(id => nameOf(id) ?? '친구')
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
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const showNotice = useNoticeStore(state => state.show)
    // 보낸 뒤에는 이 화면을 닫고 매칭 > 초대장 탭으로 돌아가 토스트로 알린다.
    // 뒤로 가기·replace 모두 보내기 화면을 기록에서 지나가게 해 뒤로 가기로 다시 오지 않는다.
    // 보내는 중에 사용자가 다른 화면으로 떠났으면 그 화면을 건드리지 않고 토스트만 띄운다.
    const mounted = useRef(true)
    useEffect(() => {
        mounted.current = true
        return () => {
            mounted.current = false
        }
    }, [])
    const finish = (groupId?: number) => {
        queryClient.invalidateQueries({ queryKey: ['invitations'] })
        showNotice(
            sentNotice(isGroup, groupTargets.length, nameOf(inviteeId)),
            isGroup && groupId
                ? { label: '보기', to: `/invitation-group/${groupId}` }
                : {
                      label: '보기',
                      run: () => {
                          const el = document.getElementById(SENT_SECTION_ID)
                          el?.scrollIntoView({ block: 'center' })
                          el?.focus({ preventScroll: true })
                      }
                  }
        )
        // 매칭 화면에서 왔으면 뒤로 가서 그 자리(탭·스크롤)로 돌아간다. 같은 화면이 기록에 두 번 쌓이지 않는다.
        // 주소로 바로 들어왔으면 돌아갈 곳이 없으니 이 화면을 매칭 > 초대장 탭으로 바꾼다.
        leaveGuard.release()
        if (!mounted.current) return
        if (fromMatching) navigate(-1)
        else navigate(AFTER_SEND_PATH, { replace: true })
    }
    const single = useSendInvitation({
        onSuccess: () => {
            clearInviteDraft()
            finish()
        },
        onError: () => undefined
    })
    const sendInvitation = single.mutate
    const isPending = isGroup ? groupSend.isPending : single.isPending
    const isSuccess = isGroup ? groupSend.isSuccess : single.isSuccess
    // 보내는 중이나 보낸 뒤(화면이 닫히는 사이)에는 문구·디자인을 바꾸지 못하게 한다
    const locked = isPending || isSuccess
    // 같은 프레임 안의 두 번째 클릭은 isPending 이 반영되기 전에 들어오므로 ref 로 막는다(F40, 15번 검증 결함 1).
    // 성공하면 화면을 닫으므로 잠금은 실패했을 때만 푼다.
    const sendingRef = useRef(false)
    const handleSendInvitation = () => {
        if (sendingRef.current || locked || blocked) return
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
                    onSuccess: res => {
                        clearInviteDraft()
                        finish(res?.data?.groupId)
                    },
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
    return (
        <div
            className={`flex h-full w-full flex-col justify-between gap-20 overflow-y-auto pt-20`}>
            {leaveGuard.dialog}
            {/* 보이는 제목이 없는 화면이라 화면낭독기용 제목을 둔다(A5) */}
            <h1 className="sr-only">
                {isGroup ? '그룹 초대장 보내기' : '초대장 보내기'}
            </h1>
            {isGroup && groupTargets.length > 0 && (
                <p className="text-body2-semibold text-gray-7 break-keep">
                    받는 친구 {groupTargets.length}명: {names.join(', ')}
                </p>
            )}
            {/* 카드 디자인 고르기: 네 개 모두 보이고 고른 것에 테두리와 체크를 둔다 */}
            <div
                role="group"
                aria-labelledby="invitation-design-title"
                className="flex flex-col gap-8">
                <h2
                    id="invitation-design-title"
                    className="text-body2-semibold text-gray-7">
                    초대장 디자인
                </h2>
                <div className="flex flex-row items-center justify-between gap-10 p-5">
                    {cardList.map((card, index) => (
                        <CardItem
                            key={index}
                            {...card}
                            selected={selectedCard === index}
                            disabled={locked}
                            label={`초대장 디자인 ${index + 1}`}
                            onClick={() => setSelectedCard(index)}
                        />
                    ))}
                </div>
            </div>
            {/* 초대장 카드 */}
            <InvitationCard
                Graphic={cardList[selectedCard].graphic}
                bgColor={cardList[selectedCard].bgColor}
                shade={cardList[selectedCard].shade}
                from={myName || '나'}
                showEditButton={true}
                isEditing={isEditing}
                editText={editText}
                setEditText={setEditText}
                setIsEditing={setIsEditing}
                maxLength={INVITATION_MESSAGE_MAX}
                editDisabled={locked}
            />
            {/* 보내기 버튼: 안내 문구가 늘어도 버튼이 화면 밖·하단 내비 뒤로 밀리지 않게 아래에 붙인다(15번 검증 결함 2) */}
            {/* 위쪽 16px 을 바탕색으로 흐리게 덮어, 카드가 버튼 영역 밑으로 이어진다는 걸 보인다(잘린 것처럼 보이던 DV1-14, DS-26) */}
            <div className="bg-gray-1 before:from-gray-1 sticky bottom-0 flex flex-col gap-8 pt-8 pb-20 before:pointer-events-none before:absolute before:inset-x-0 before:-top-16 before:h-16 before:bg-gradient-to-t before:to-transparent before:content-['']">
                {(notice || precheck || !trimmed) && (
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7 text-center break-keep">
                        {notice ||
                            precheck ||
                            '초대장에 보낼 문구를 입력해 주세요.'}
                    </p>
                )}
                <button
                    type="button"
                    disabled={
                        locked || Boolean(precheck) || !trimmed || blocked
                    }
                    aria-busy={locked}
                    // 보내는 중에는 색을 두고 글자만 바꾼다. 보낼 수 없을 때만 회색(DS-19)
                    className={buttonClass({
                        size: 'lg',
                        off:
                            !locked &&
                            (Boolean(precheck) || !trimmed || blocked)
                    })}
                    onClick={handleSendInvitation}>
                    {locked
                        ? '보내는 중…'
                        : isGroup
                          ? // 인원이 맞지 않으면 위 안내가 이유를 말하므로 숫자를 빼고 이름만 둔다(DW4-19)
                            precheck
                              ? '초대장 보내기'
                              : `${groupTargets.length}명에게 초대장 보내기`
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
    selected,
    disabled,
    onClick
}: {
    graphic: React.ReactNode
    bgColor: string
    label: string
    selected: boolean
    disabled: boolean
    onClick: () => void
}) => {
    return (
        <div
            {...pressable(onClick, { label, selected, disabled })}
            className={`rounded-12 relative flex aspect-square max-w-111 min-w-0 flex-1 flex-col items-center justify-center overflow-hidden ${bgColor} [&>svg]:max-h-full [&>svg]:max-w-full ${
                selected ? 'ring-gray-8 ring-3 ring-offset-2' : 'opacity-80'
            } ${disabled ? 'cursor-default' : 'cursor-pointer'}`}>
            {graphic}
            {selected && (
                <span
                    aria-hidden="true"
                    className="bg-gray-8 absolute top-4 right-4 flex size-20 items-center justify-center rounded-full text-[12px] leading-none text-white">
                    ✓
                </span>
            )}
        </div>
    )
}
