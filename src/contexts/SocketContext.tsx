// SocketContext.tsx
// 대기실 소켓 Provider. 일을 셋으로 나눠 socket/ 아래에 둔다.
// - useRoomSocket: 소켓 만들기(로그인·방이 바뀔 때만)
// - useRoomConnection: 연결 관리(다시 붙기, 위쪽 띠 상태)
// - useRoomState + useRoomEvents: 방 상태와 서버 이벤트 구독
// 여기서는 셋을 묶고, 리스너를 다 붙인 뒤 처음 한 번 연결하고, 화면에 줄 값을 만든다.
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState
} from 'react'
import type { Socket } from 'socket.io-client'
import { useNavigate, useParams } from 'react-router-dom'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { loadMenuCategories } from '@/lib/menuCategories'
import { RoomConnectionBanner } from '@/components/features/onboarding/RoomConnectionBanner'
import { useRoomSocket } from './socket/useRoomSocket'
import { useRoomConnection } from './socket/useRoomConnection'
import { useRoomState } from './socket/useRoomState'
import { useRoomEvents } from './socket/useRoomEvents'
import type { Category, Participant, SocketContextValue } from './socket/types'

export type { Candidate, Participant } from './socket/types'
export { restoreRetryDelay } from '@/lib/roomSocketState'

// 리스너 effect 가 처음 connect() 를 부른 소켓(#78 리뷰 minor)
const firstConnected = new WeakSet<Socket>()

const SocketContext = createContext<SocketContextValue | null>(null)
export const useSocket = () => {
    const ctx = useContext(SocketContext)
    if (!ctx) throw new Error('useSocket must be used inside <SocketProvider>')
    return ctx
}
/**
 * 방 참여자 명단. 대기실 밖(Provider 없음)에서는 빈 목록을 준다.
 * 투표 카드의 프로필 사진·채팅 이름처럼 있으면 쓰고 없으면 기본값을 쓰는 곳에서 쓴다.
 */
export const useRoomParticipants = (): Participant[] =>
    useContext(SocketContext)?.participants ?? EMPTY_PARTICIPANTS
const EMPTY_PARTICIPANTS: Participant[] = []

export function SocketProvider({
    children,
    unlocked
}: {
    children: React.ReactNode
    /** 끊긴 동안에도 쓸 수 있는 것(채팅). 끊긴 동안 쓴 채팅은 기다렸다가 다시 붙으면 보낸다(useChatDelivery, C-QA2) */
    unlocked?: React.ReactNode
}) {
    const navigate = useNavigate()
    const { roomId } = useParams<{ roomId: string }>()
    const { matchType } = useParams<{
        matchType: 'announcement' | 'invitation'
    }>()
    const room = useRoomState()
    const [categories, setCategories] = useState<Category[]>([])
    useEffect(() => {
        let active = true
        // 실패해도 메뉴 카드는 '이미지 준비 중'과 이름으로 보인다(ThumbImg). 처리하지 않은 거부로 남기지 않는다.
        loadMenuCategories()
            .then(data => {
                if (active) setCategories(data)
            })
            .catch(error =>
                console.warn('메뉴 카테고리를 받지 못했어요.', error)
            )
        return () => {
            active = false
        }
    }, [])

    const socket = useRoomSocket({
        matchType,
        roomId,
        navigate,
        onNewSocket: room.resetStageSeq
    })
    // 리스너는 연결 관리 → 방 이벤트 순서로 붙는다(같은 이벤트면 붙인 순서로 불린다)
    const { online, linkState, retryConnection } = useRoomConnection({
        socket,
        matchType,
        roomId,
        navigate,
        stageRef: room.stageRef
    })
    useRoomEvents({ socket, matchType, roomId, navigate, room })
    // 자식 화면의 effect(같은 커밋에서 먼저 실행)와 위 리스너가 모두 붙은 뒤에 연결한다.
    // 소켓마다 처음 한 번만 연결한다. matchType 만 바뀌면 이 effect 가 아직 state 에 남은 옛 소켓
    // (생성 effect 가 방금 close 한 것)으로 다시 돌아, 닫은 소켓을 다시 붙이게 된다(#78 리뷰 minor).
    // 그 뒤 재연결은 socket.io 와 restore-pending 처리, reconnect() 가 맡는다.
    useEffect(() => {
        if (!socket || firstConnected.has(socket)) return
        firstConnected.add(socket)
        if (socket.disconnected) socket.connect()
    }, [socket, matchType])

    const locked = Boolean(socket) && !online && room.stage !== 'finish'
    const { withSeq } = room
    const reconnect = useCallback(() => {
        if (!socket) return
        socket.disconnect()
        socket.connect()
    }, [socket])
    const extendStage = useCallback(() => {
        socket?.emit('extend-stage', withSeq({}))
    }, [socket, withSeq])
    const recoordinate = useCallback(
        (target: string) => {
            socket?.emit('recoordinate', withSeq({ stage: target }))
        },
        [socket, withSeq]
    )
    const rerollMenu = useCallback(() => {
        socket?.emit('reroll-menu', withSeq({}))
    }, [socket, withSeq])

    // 화면에 주는 값. 띠 글자(다시 연결하는 중·다시 연결됐어요)처럼 화면이 안 쓰는 값만 바뀌면 같은 객체를 줘서
    // useSocket() 쓰는 화면이 다시 그려지지 않게 한다. 붙음·끊김(online)은 준비 버튼이 socket.connected 로 그리므로 넣는다
    const value = useMemo<SocketContextValue>(
        () => ({
            socket,
            connected: online,
            roomId,
            chatMessages: room.chatMessages,
            initialState: room.initialState,
            setInitialState: room.setInitialState,
            categories,
            participants: room.participants,
            setParticipants: room.setParticipants,
            readyCount: room.readyCount,
            participantCount: room.participantCount,
            stage: room.stage,
            matchType: matchType as 'announcement' | 'invitation',
            setStage: room.setStage,
            setReadyCount: room.setReadyCount,
            setParticipantCount: room.setParticipantCount,
            isSelfReady: room.isSelfReady,
            setIsSelfReady: room.setIsSelfReady,
            finalState: room.finalState,
            setFinalState: room.setFinalState,
            finalStateMessage: room.finalStateMessage,
            dateSelections: room.dateSelections,
            timeSelections: room.timeSelections,
            locationInitial: room.locationInitial,
            meetingAtInitial: room.meetingAtInitial,
            notice: room.notice,
            stageBanner: room.stageBanner,
            reconnect,
            stageSeq: room.stageSeq,
            stageTimer: room.stageTimer,
            withSeq,
            extendStage,
            recoordinate,
            rerollMenu
        }),
        [
            socket,
            online,
            roomId,
            matchType,
            categories,
            room.chatMessages,
            room.initialState,
            room.setInitialState,
            room.participants,
            room.setParticipants,
            room.readyCount,
            room.participantCount,
            room.stage,
            room.setStage,
            room.setReadyCount,
            room.setParticipantCount,
            room.isSelfReady,
            room.setIsSelfReady,
            room.finalState,
            room.setFinalState,
            room.finalStateMessage,
            room.dateSelections,
            room.timeSelections,
            room.locationInitial,
            room.meetingAtInitial,
            room.notice,
            room.stageBanner,
            room.stageSeq,
            room.stageTimer,
            reconnect,
            withSeq,
            extendStage,
            recoordinate,
            rerollMenu
        ]
    )
    const { setNotice } = room

    return (
        <SocketContext.Provider value={value}>
            <RoomConnectionBanner
                state={linkState}
                onRetry={retryConnection}
                // 조율방 나가기 버튼(DS-10 RoomLeaveButton)과 같은 곳으로 간다. 방은 그대로 진행되고 알림함에서 다시 들어온다.
                // 끊긴 동안에는 단계 화면이 잠겨(inert) 그 버튼을 누를 수 없어 띠가 대신 나가는 길을 맡는다.
                onLeave={() => navigate('/noti', { replace: true })}
                onHome={() => navigate('/', { replace: true })}
            />
            {/* 끊긴 동안 고른 값·준비·채팅은 서버에 가지 않는다. 화면은 보이되 누를 수 없게 잠근다(ST-03, FL-06).
                완료 화면은 더 보낼 것이 없어 잠그지 않는다. 띠는 이 바깥에 있어 다시 시도·나가기를 누를 수 있다 */}
            <div
                className="contents"
                inert={locked}
                aria-busy={locked || undefined}>
                {children}
            </div>
            {unlocked}
            <ActionToast
                message={room.notice}
                onClose={() => setNotice(null)}
                durationMs={5000}
            />
        </SocketContext.Provider>
    )
}
