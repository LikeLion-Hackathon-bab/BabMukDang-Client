import { useEffect } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import type { Socket } from 'socket.io-client'
import { STAGE_RESULT_KEY } from '@/components/features/onboarding/roomText'
import {
    actionRejectedNotice,
    isChatPayload,
    meetingSaveFailedNotice,
    roomDissolvedNotice,
    stageRetryNotice,
    stageBannerOf
} from '@/lib/roomNotice'
import {
    decideStageSeq,
    finalStateMessageOf,
    unwrapFinalState
} from '@/lib/roomSocketState'
import { toStageTimer } from '@/lib/stageTimer'
import { useAuthStore } from '@/store/authStore'
import { createSubscriber } from './subscribe'
import type {
    ChatMessageDto,
    DateSelection,
    FinalState,
    TimeSelection
} from './types'
import type { RoomState } from './useRoomState'

// 이벤트 구독: 서버가 보내는 방 이벤트를 방 상태(useRoomState)에 옮긴다. 이벤트 이름과 데이터 모양은 그대로다.
export function useRoomEvents({
    socket,
    matchType,
    roomId,
    navigate,
    room
}: {
    socket: Socket | null
    matchType: string | undefined
    roomId: string | undefined
    navigate: NavigateFunction
    room: RoomState
}) {
    const {
        stageRef,
        stageSeqRef,
        freshConnectRef,
        setNotice,
        setStageBanner,
        setChatMessages,
        setInitialState,
        setParticipants,
        setReadyCount,
        setParticipantCount,
        setStage,
        setIsSelfReady,
        setStageSeq,
        setStageTimer,
        setFinalState,
        setFinalStateMessage,
        setLocationInitial,
        setMeetingAtInitial,
        setDateSelections,
        setTimeSelections
    } = room
    useEffect(() => {
        if (!socket) return
        const { on, dispose } = createSubscriber(socket)
        // 연결(재연결) 뒤 첫 stage-changed 는 서버의 지금 상태로 받는다
        on('connect', () => {
            freshConnectRef.current = true
        })
        // F46 (contracts/room-leave-events.md): 나간 본인(다른 탭 포함)과 해산된 방. 서버가 소켓을 끊는다.
        const leaveTo = (toast: string) => {
            socket.disconnect()
            navigate('/matching', { replace: true, state: { toast } })
        }
        on('room-left', () => leaveTo('대기실에서 나왔어요.'))
        on('room-dissolved', (data?: { reason?: string; message?: string }) =>
            leaveTo(roomDissolvedNotice(data))
        )
        on('leave-room', data => {
            if (!Array.isArray(data)) return
            setParticipants(data)
            // 누가 대기실에서 나가면 서버가 모두의 준비를 푼다. 내 준비가 풀렸으면 버튼도 준비 전으로 돌린다.
            // 안 돌리면 '0/2명 준비 완료'로 남아 선택이 잠기고, 두 번 눌러야 다시 준비된다
            const myId = useAuthStore.getState().userId
            const me = data.find(
                (p: { userId?: string | number }) =>
                    myId != null && String(p?.userId) === String(myId)
            )
            if (me && me.ready === false) setIsSelfReady(false)
        })
        // user 가 없는 값은 채팅 줄로 받지 않는다(CE-07)
        on('chat-messages', (data: unknown) => {
            if (Array.isArray(data))
                setChatMessages(data.filter(isChatPayload) as ChatMessageDto[])
        })
        on(
            'ready-state-changed',
            (data: { readyCount: number; participantCount: number }) => {
                setReadyCount(data.readyCount)
                setParticipantCount(data.participantCount)
            }
        )
        // contracts/socket-followups.md §1: {reason, message, retryable}. 옛 Socket 은 본문이 없다
        on(
            'meeting-save-failed',
            (data?: {
                reason?: string
                message?: string
                retryable?: boolean
            }) => {
                setIsSelfReady(false)
                setReadyCount(0)
                // retryable=false(운영 설정 문제)는 다시 준비해도 실패하므로 나중에 시도하라고만 안내한다
                setNotice(meetingSaveFailedNotice(data))
            }
        )
        // §2: 카운트다운·저장 중이라 표·선택이 거부됨. 곧 오는 initial-state-response 로 화면이 되돌아간다
        // search-failed 는 방 전체에 온다. 자동으로 다시 연결하지 않고, 식당 화면의 '다시 검색하기'로만 다시 연결한다
        on(
            'action-rejected',
            (data?: {
                reason?: string
                message?: string
                event?: string
                stage?: string
            }) => {
                // reason 으로 Client 문구를 고른다. 식당 단계의 검색 실패는 식당 화면 안내만 쓴다(CE-05, CE-06)
                const message = actionRejectedNotice(data, stageRef.current)
                if (message) setNotice(message)
            }
        )
        // §11: 장소 후보를 1인 한도(2개)보다 많이 넣으면 마지막 후보가 바뀌었다고 넣은 사람에게만 알려 준다(F48)
        on('location-candidate-replaced', (data?: { message?: string }) => {
            if (typeof data?.message === 'string' && data.message)
                setNotice(data.message)
        })
        // 이미 후보에 있는 장소를 넣으면 새 후보를 만들지 않았다고 넣은 사람에게만 알려 준다(C-RM3)
        on('location-candidate-duplicate', (data?: { message?: string }) => {
            setNotice(
                typeof data?.message === 'string' && data.message
                    ? data.message
                    : '이미 후보에 있는 장소예요.'
            )
        })
        // 단계 마감이 바뀜(연장, 마감, 아무도 없어서 멈춤 뒤 다시 걸림)
        on(
            'stage-timer',
            (data?: {
                stage?: unknown
                stageSeq?: unknown
                deadlineAt?: unknown
                serverNow?: unknown
                extended?: unknown
                extendMs?: unknown
                message?: unknown
            }) => {
                if (!data) return
                // 늦게 온 이전 단계의 타이머는 버린다
                if (
                    typeof data.stageSeq === 'number' &&
                    data.stageSeq < stageSeqRef.current
                )
                    return
                setStageTimer(toStageTimer(data, stageRef.current))
                if (typeof data.message === 'string' && data.message)
                    setNotice(data.message)
            }
        )
        on('stage-changed', data => {
            // 단계 번호(E2E-16-E01): 늦게 온 옛 전환은 버리고, 번호가 건너뛰면 방 상태를 다시 받는다
            const decision = decideStageSeq(
                data,
                stageSeqRef.current,
                freshConnectRef.current,
                stageRef.current
            )
            if (decision.kind === 'no-seq') {
                setStageTimer(null)
            } else {
                freshConnectRef.current = false
                if (decision.kind === 'stale') return
                setStageTimer(toStageTimer(data, data.stage))
                // 다시 보낸 같은 단계(sync-room·거절 뒤 상태)는 화면을 그대로 둔다. 준비 표시도 풀지 않는다
                if (decision.kind === 'same') return
                if (decision.resync) socket.emit('sync-room')
                stageSeqRef.current = decision.seq
                setStageSeq(decision.seq)
            }
            // 동점(tie)·공통 날짜/시간 없음(no-common-date/time)이면 message가 붙어 같은/이전 단계로 돌아온다.
            // 보통 전환이면 이전 단계의 안내를 지운다(16번 R-2: 동점 안내가 완료 화면까지 남음).
            // 동점은 토스트 대신 화면 위 배너로 남긴다(토스트가 메뉴 이름을 가렸다, C-RM2)
            const banner = stageBannerOf(data)
            setStageBanner(banner)
            setNotice(banner ? null : stageRetryNotice(data))
            // 동점이면 Socket 이 먼저 보낸 final-state(최다 득표 중 첫 후보)는 결정이 아니다.
            // 그 단계 값을 태그·토스트에서 뺀다(16번 R-2, F55·F57).
            if (data?.reason === 'tie') {
                const key = STAGE_RESULT_KEY[data.stage]
                if (key)
                    setFinalStateMessage(prev => ({
                        ...prev,
                        [key]: undefined
                    }))
            }
            setStage(data.stage)
            // 바로 뒤에 오는 room-assigned 가 같은 묶음에서 처리돼도 이 단계를 읽게 그리기 전에 맞춘다(C-RM4)
            stageRef.current = data.stage
            // 방 번호 없이 들어왔으면 주소는 room-assigned 가 만든다('/단계/undefined' 로 가지 않게)
            if (roomId)
                navigate(`/${matchType}/${data.stage}/${roomId}`, {
                    replace: true
                })
            setIsSelfReady(false)
        })

        on('initial-state-response', data => {
            if (data?.stage) setInitialState(data)
            if (Array.isArray(data?.participants)) {
                setParticipants(data.participants)
                setLocationInitial(data.locationInitial)
                setMeetingAtInitial(data.meetingAt)
            }
            if (data?.stage === 'date' && Array.isArray(data?.initialState)) {
                setDateSelections(data.initialState)
            }
            if (data?.stage === 'time' && Array.isArray(data?.initialState)) {
                setTimeSelections(data.initialState)
            }
        })
        // 방이 자동 할당되었을 때, URL을 갱신하여 roomId를 반영.
        // 리스너는 소켓마다 한 번 붙으므로 단계는 붙일 때 값(stage)이 아니라 지금 값(stageRef)을 쓴다(C-RM4)
        on('room-assigned', (data: { roomId: string }) => {
            if (!roomId && data?.roomId) {
                navigate(`/${matchType}/${stageRef.current}/${data.roomId}`, {
                    replace: true
                })
            }
        })
        on('join-room', data => {
            setParticipants(data)
        })
        on('date-updated', (data: DateSelection[]) => {
            if (Array.isArray(data)) setDateSelections(data)
        })
        on('time-updated', (data: TimeSelection[]) => {
            if (Array.isArray(data)) setTimeSelections(data)
        })
        on(
            'final-state-response',
            (event: FinalState | { finalState: FinalState } | null) => {
                const data = unwrapFinalState(event)
                setFinalState(data)
                setFinalStateMessage(finalStateMessageOf(data))
            }
        )
        return dispose
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [socket, matchType])
}
