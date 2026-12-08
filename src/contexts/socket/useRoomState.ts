import { useCallback, useEffect, useRef, useState } from 'react'
import type { StageTimer } from '@/lib/stageTimer'
import type {
    ChatMessageDto,
    DateSelection,
    FinalState,
    FinalStateMessage,
    Participant,
    StageData,
    TimeSelection
} from './types'

// 방 상태(단계·참가자·준비·선택·확정 값·안내). 값을 바꾸는 쪽은 useRoomEvents(서버 이벤트)와 화면이다.
export function useRoomState() {
    // 단계 재선택 안내(stage-changed.message, contracts/stage-retry.md)
    const [notice, setNotice] = useState<string | null>(null)
    const [stageBanner, setStageBanner] = useState<string | null>(null)
    const [chatMessages, setChatMessages] = useState<ChatMessageDto[]>([])
    const [initialState, setInitialState] = useState<StageData | null>(null)
    const [participants, setParticipants] = useState<Participant[]>([])
    const [readyCount, setReadyCount] = useState(0)
    const [participantCount, setParticipantCount] = useState(0)
    const [stage, setStage] = useState('waiting')
    // 리스너는 소켓을 만들 때 한 번 붙으므로 최신 단계는 ref 로 읽는다
    const stageRef = useRef(stage)
    useEffect(() => {
        stageRef.current = stage
    }, [stage])
    const [isSelfReady, setIsSelfReady] = useState(false)
    // 단계 번호와 마감. 리스너는 소켓마다 한 번 붙으므로 번호는 ref 로도 둔다
    const [stageSeq, setStageSeq] = useState(0)
    const stageSeqRef = useRef(0)
    // 연결(재연결) 뒤 첫 stage-changed 는 서버의 지금 상태다. 번호가 줄었어도 받는다
    const freshConnectRef = useRef(true)
    const [stageTimer, setStageTimer] = useState<StageTimer | null>(null)
    const [finalState, setFinalState] = useState<FinalState | null>(null)
    const [finalStateMessage, setFinalStateMessage] =
        useState<FinalStateMessage>({
            'exclude-menu': undefined,
            location: undefined,
            menu: undefined,
            restaurant: undefined
        })
    const [locationInitial, setLocationInitial] = useState<string | undefined>(
        undefined
    )
    const [meetingAtInitial, setMeetingAtInitial] = useState<
        string | undefined
    >(undefined)
    const [dateSelections, setDateSelections] = useState<DateSelection[]>([])
    const [timeSelections, setTimeSelections] = useState<TimeSelection[]>([])

    // 새 방(또는 새 소켓)은 단계 번호를 처음부터 센다. 옛 방 번호가 남으면 새 방의 전환을 모두 버린다
    const resetStageSeq = useCallback(() => {
        stageSeqRef.current = 0
        setStageSeq(0)
        setStageTimer(null)
    }, [])
    // 번호는 ref 로 읽으므로 한 번만 만든다(화면 effect 의 의존값이 바뀌지 않게)
    const withSeq = useCallback(
        <T extends object>(payload: T): T & { stageSeq?: number } =>
            stageSeqRef.current > 0
                ? { ...payload, stageSeq: stageSeqRef.current }
                : payload,
        []
    )

    return {
        notice,
        setNotice,
        stageBanner,
        setStageBanner,
        chatMessages,
        setChatMessages,
        initialState,
        setInitialState,
        participants,
        setParticipants,
        readyCount,
        setReadyCount,
        participantCount,
        setParticipantCount,
        stage,
        setStage,
        stageRef,
        isSelfReady,
        setIsSelfReady,
        stageSeq,
        setStageSeq,
        stageSeqRef,
        freshConnectRef,
        stageTimer,
        setStageTimer,
        finalState,
        setFinalState,
        finalStateMessage,
        setFinalStateMessage,
        locationInitial,
        setLocationInitial,
        meetingAtInitial,
        setMeetingAtInitial,
        dateSelections,
        setDateSelections,
        timeSelections,
        setTimeSelections,
        resetStageSeq,
        withSeq
    }
}

export type RoomState = ReturnType<typeof useRoomState>
