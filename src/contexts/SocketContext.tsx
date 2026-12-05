// SocketContext.tsx
import type { PlaceRef } from '@/lib/placeRef'
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState
} from 'react'
import type { Socket } from 'socket.io-client'
import { io } from 'socket.io-client'
import { useAuthStore } from '@/store/authStore'
import { useNavigate, useParams } from 'react-router-dom'
import { refresh } from '@/apis'
import { isTokenExpiring } from '@/apis/client'
import { ActionToast } from '@/components/features/profile/ActionToast'
import {
    formatRoomDate,
    STAGE_RESULT_KEY
} from '@/components/features/onboarding/roomText'
import { loadMenuCategories, type MenuCategory } from '@/lib/menuCategories'
import {
    actionRejectedNotice,
    isChatPayload,
    isDeniedConnectError,
    meetingSaveFailedNotice,
    roomDissolvedNotice,
    stageRetryNotice,
    stageBannerOf
} from '@/lib/roomNotice'
import { toStageTimer, type StageTimer } from '@/lib/stageTimer'
import {
    BANNER_DELAY_MS,
    RoomConnectionBanner,
    type RoomLinkState
} from '@/components/features/onboarding/RoomConnectionBanner'

interface ChatMessageDto {
    messageId: string
    roomId: string
    user: {
        userId: string | null
        username: string
    }
    text?: string
    imageUrl?: string
    createdAt: string
}
type Category = MenuCategory
const RESTORE_RETRY_MAX = 5
// 서버가 끊은 연결(io server disconnect)은 socket.io 가 다시 붙지 않는다. 우리가 붙되, 안정되기 전 이만큼 넘게
// 다시 끊기면(중복 접속 정리 등) 그만두고 '연결하지 못했어요'를 보인다(ST-03)
const SERVER_DROP_RETRY_MAX = 2
// 다시 붙은 뒤 이만큼 붙어 있으면 위 횟수를 처음부터 센다
const STABLE_CONNECTION_MS = 10_000
// 자동 재연결 횟수(약 1·2·4·5·5…초 간격, 합쳐 40초 안팎). 넘기면 '다시 시도'를 보인다(ST-04)
const RECONNECT_ATTEMPTS = 10
// 1초에서 시작해 두 배씩, 5초를 넘지 않게
// 리스너 effect 가 처음 connect() 를 부른 소켓(#78 리뷰 minor)
const firstConnected = new WeakSet<Socket>()

export const restoreRetryDelay = (attempt: number) =>
    Math.min(1000 * 2 ** attempt, 5000)

const SocketContext = createContext<{
    socket: Socket | null
    roomId: string | undefined
    chatMessages: ChatMessageDto[]
    initialState: StageData | null
    setInitialState: (initialState: StageData | null) => void
    categories: Category[]
    participants: Participant[]
    setParticipants: (participants: Participant[]) => void
    readyCount: number
    participantCount: number
    stage: string
    matchType: 'announcement' | 'invitation'
    setStage: (stage: string) => void
    setReadyCount: (readyCount: number) => void
    setParticipantCount: (participantCount: number) => void
    isSelfReady: boolean
    setIsSelfReady: (isSelfReady: boolean) => void
    finalState: FinalState | null
    setFinalState: (finalState: FinalState | null) => void
    finalStateMessage: {
        date?: string
        location?: string
        'exclude-menu'?: string[]
        menu?: string
        restaurant?: string
    }
    dateSelections: { userId: string; dates: string[] }[]
    timeSelections: { userId: string; times: string[] }[]
    locationInitial: string | undefined
    meetingAtInitial: string | undefined
    // 단계 재선택·저장 실패 안내(ActionToast). 보이는 동안 결과 토스트(ToastMessage)는 숨긴다
    notice: string | null
    /** 단계 화면 위에 남겨 두는 안내(동점 다시 투표). 다음 단계 전환에서 지운다 */
    stageBanner: string | null
    // 식당 검색 실패(action-rejected search-failed) 뒤 사용자가 누를 때만 다시 연결해 다시 검색한다(§2)
    reconnect: () => void
    // 단계 번호(stage-changed.stageSeq). 옛 Socket 은 보내지 않아 0
    stageSeq: number
    // 단계 마감(서버 기준). 마감이 없으면 null
    stageTimer: StageTimer | null
    // 고르기·준비 요청에 단계 번호를 붙인다. 옛 Socket(번호 0)이면 그대로 둔다
    withSeq: <T extends object>(payload: T) => T & { stageSeq?: number }
    // 지금 단계 마감을 늘린다(한 번에 30초, 단계마다 방 3번·한 사람 2번. 횟수는 서버가 정한다)
    extendStage: () => void
    // 확정 전에 앞 단계(장소 투표·메뉴 등)로 돌아가 다시 고른다
    recoordinate: (stage: string) => void
    /** 메뉴 단계에서 AI 메뉴를 다시 추천받는다(C-RM3) */
    rerollMenu: () => void
} | null>(null)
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
export interface Participant {
    userId: string
    username: string
    userProfileImageURL: string
    ready: boolean
}
type DateSelection = { userId: string; dates: string[] }
type TimeSelection = { userId: string; times: string[] }
// 장소 후보(C-KP1). 서버는 카카오 이름·좌표를 갖고 있지 않다. 화면이 ref 로 다시 찾는다
export type Candidate = {
    id: string
    label: string
    ref: PlaceRef
    placeType?: { key?: string; label?: string }
    selectedUsers?: string[]
    isSelected?: boolean
}
type Place = {
    id: string
    place_name: string
    category_name: string
    category_group_name: string
    distance: string
    road_address_name: string
    address_name: string
    phone: string
    place_url?: string
    selectUsers: string[]
    pinned?: boolean
}
type StageData =
    | { stage: 'date'; initialState: DateSelection[] }
    | { stage: 'time'; initialState: TimeSelection[] }
    | {
          stage: 'location' | 'location-vote'
          initialState: { candidates: Candidate[] }
      }
    | {
          stage: 'exclude-menu'
          initialState: {
              userId: string
              menuList: { code: string; label: string }[]
          }[]
      }
    | {
          stage: 'menu'
          initialState: {
              availableMenus: { code: number; label: string }[]
              menuPerUserSelections: {
                  menuId: string
                  selectedUsers: string[]
              }[]
          }
      }
    | {
          stage: 'restaurant'
          initialState: {
              // 단계를 연 첫 응답에만 서버 검색 결과가 온다. 그 뒤(새로고침·재입장)는 빈 배열이고
              // candidateIds 와 searchRef·pinnedRef 로 화면이 다시 찾는다(C-KP1)
              initialRestaurants: Place[]
              candidateIds?: string[]
              pinnedId?: string
              pinnedRef?: PlaceRef
              searchRef?: PlaceRef & { radius?: number }
              names?: Record<string, string>
              searchPending?: boolean
              restaurantUserList: { userId: string; restaurantId: string }[]
              // Socket 608d164: 검색 실패 표시와 안내(옛 Socket 은 없음)
              searchFailed?: boolean
              message?: string
          }
      }
type FinalState = {
    date?: string
    time?: string
    // 장소·식당은 글자(label)와 다시 찾을 참조(ref)만 온다(C-KP1)
    location?: { id?: string; label?: string; ref?: PlaceRef }
    menu?: { label: string }
    excludeMenu?: { label: string }[]
    restaurant?: {
        id?: string
        label?: string
        ref?: PlaceRef
        pinned?: boolean
    }
}
export function SocketProvider({ children }: { children: React.ReactNode }) {
    const [connectionFailed, setConnectionFailed] = useState(false)
    // 다시 연결해도 안 되는 거절(대기실 멤버 아님, 잘못된 토큰). 다시 연결 대신 홈으로 안내한다(CE-29)
    const [connectionDenied, setConnectionDenied] = useState(false)
    // 단계 재선택 안내(stage-changed.message, contracts/stage-retry.md)
    const [notice, setNotice] = useState<string | null>(null)
    const [stageBanner, setStageBanner] = useState<string | null>(null)
    const [socket, setSocket] = useState<Socket | null>(null)
    // 토큰 값이 아니라 '있는가'만 본다. 갱신할 때마다 소켓을 새로 만들면 방에서 나갔다 들어온 것이 되어
    // 서버가 모두의 준비를 풀었다(ST-02). 새 토큰은 다음 (재)연결 때 auth 함수가 읽는다.
    // 다른 계정 토큰으로 바뀌면 client.ts 가 페이지를 다시 불러오므로 같은 소켓을 다른 사람이 쓰지 않는다.
    const hasToken = useAuthStore(state => Boolean(state.accessToken))
    const navigate = useNavigate()
    const { roomId } = useParams<{ roomId: string }>()
    const { matchType } = useParams<{
        matchType: 'announcement' | 'invitation'
    }>()
    const [chatMessages, setChatMessages] = useState<ChatMessageDto[]>([])
    const [initialState, setInitialState] = useState<StageData | null>(null)
    const [categories, setCategories] = useState<Category[]>([])
    const [participants, setParticipants] = useState<Participant[]>([])
    const [readyCount, setReadyCount] = useState(0)
    const [participantCount, setParticipantCount] = useState(0)
    const [stage, setStage] = useState('waiting')
    // connect_error 리스너는 소켓을 만들 때 한 번 붙으므로 최신 단계는 ref 로 읽는다
    const stageRef = useRef(stage)
    useEffect(() => {
        stageRef.current = stage
    }, [stage])
    const [isSelfReady, setIsSelfReady] = useState(false)
    // 연결 상태(ST-03·ST-04). online 이 아니면 단계 화면·채팅을 잠그고 위쪽 띠로 알린다
    const [online, setOnline] = useState(false)
    const [retrying, setRetrying] = useState(false)
    const [backOnline, setBackOnline] = useState(false)
    // 한 번이라도 붙었는지. 처음 붙는 중이면 '끊겼어요' 대신 '연결하는 중'이라고 말한다
    const [everOnline, setEverOnline] = useState(false)
    // 단계 번호와 마감. 리스너는 소켓마다 한 번 붙으므로 번호는 ref 로도 둔다
    const [stageSeq, setStageSeq] = useState(0)
    const stageSeqRef = useRef(0)
    // 연결(재연결) 뒤 첫 stage-changed 는 서버의 지금 상태다. 번호가 줄었어도 받는다
    const freshConnectRef = useRef(true)
    const [stageTimer, setStageTimer] = useState<StageTimer | null>(null)
    const [finalState, setFinalState] = useState<FinalState | null>(null)
    const [finalStateMessage, setFinalStateMessage] = useState<{
        date?: string
        location?: string
        menu?: string
        restaurant?: string
        'exclude-menu'?: string[]
    }>({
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
    const [dateSelections, setDateSelections] = useState<
        { userId: string; dates: string[] }[]
    >([])
    const [timeSelections, setTimeSelections] = useState<
        { userId: string; times: string[] }[]
    >([])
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

    // token이 설정된 후에 socket 생성
    useEffect(() => {
        if (!hasToken) {
            // 보안 S2: refresh 토큰은 쿠키에만 있어 Client가 유무를 알 수 없다. 먼저 갱신해 보고
            // 실제로 실패했을 때만 나간다. 성공하면 client.ts가 새 접근 토큰을 넣고 이 effect가 다시 돈다.
            let active = true
            refresh().catch(() => {
                if (active) navigate('/')
            })
            return () => {
                active = false
            }
        }
        // 새 방(또는 새 소켓)은 단계 번호를 처음부터 센다. 옛 방 번호가 남으면 새 방의 전환을 모두 버린다
        stageSeqRef.current = 0
        setStageSeq(0)
        setStageTimer(null)
        const s = io(`${import.meta.env.VITE_WEBSOCKET_URL}/${matchType}`, {
            query: { roomId: roomId || '' },
            reconnectionAttempts: RECONNECT_ATTEMPTS,
            // Socket 은 연결되자마자 첫 상태(initial-state-response·chat-messages)를 보낸다.
            // 리스너를 붙이기 전에 연결되면 그 상태를 놓쳐 대기실이 '0명'으로 남는다.
            // 그래서 바로 연결하지 않고, 아래 effect 가 리스너를 다 붙인 뒤 connect() 한다.
            autoConnect: false,
            // 연결·재연결할 때마다 불린다. 그래서 늘 최신 토큰을 보낸다(ST-02).
            // 곧 만료될 토큰이면 먼저 갱신한다(갱신은 client.ts 에서 한 번만 나간다). 서버는 토큰이 만료되면
            // 연결을 닫으므로, 이렇게 하면 다시 붙을 때 만료 토큰으로 거절당하는 한 바퀴를 줄인다.
            auth: cb => {
                const token = useAuthStore.getState().accessToken
                if (!token || !isTokenExpiring(token)) {
                    cb({ token })
                    return
                }
                refresh()
                    .catch(() => undefined)
                    .then(() =>
                        cb({ token: useAuthStore.getState().accessToken })
                    )
            }
        })

        setSocket(s)

        return () => {
            s.removeAllListeners()
            s.close()
        }
    }, [hasToken, roomId, matchType]) // 로그인 여부·방이 바뀔 때만 새로 만든다(토큰 갱신은 그대로 둔다)
    useEffect(() => {
        if (!socket) return
        // 새 소켓은 아직 붙지 않았다(토큰·방이 바뀌어 새로 만든 경우)
        setOnline(Boolean(socket.connected))
        // 이 effect가 붙인 핸들러만 뗀다. removeAllListeners는 같은 소켓에서 matchType만 바뀌어도
        // 페이지(OnboardingLayout·각 단계)가 붙인 리스너까지 지웠다(client-stability 제안 3).
        const offs: (() => void)[] = []
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const on = (event: string, handler: (...args: any[]) => void) => {
            socket.on(event, handler)
            offs.push(() => socket.off(event, handler))
        }
        // 재시작 뒤 Redis 복원 전이면 Socket 이 'restore-pending'(retryable)으로 거절한다.
        // 미들웨어 거절은 socket.io 가 스스로 다시 붙지 않으므로 1·2·4·5·5초 간격으로 5번까지 다시 연결한다(§3, FU-7).
        let restoreRetries = 0
        let restoreTimer: ReturnType<typeof setTimeout> | undefined
        // 이번 거절 뒤 우리가 다시 붙기로 했는지(restore-pending). 아래 연결 상태 리스너가 읽는다
        let restoreScheduled = false
        // 정리된 뒤(방을 나감 등)에는 갱신이 늦게 끝나도 닫힌 소켓을 다시 열지 않는다
        let disposed = false
        offs.push(() => {
            disposed = true
            clearTimeout(restoreTimer)
        })
        on('connect_error', (err?: Error & { data?: { reason?: string } }) => {
            restoreScheduled = false
            if (
                err?.data?.reason === 'restore-pending' &&
                restoreRetries < RESTORE_RETRY_MAX
            ) {
                const delay = restoreRetryDelay(restoreRetries)
                restoreRetries += 1
                restoreScheduled = true
                clearTimeout(restoreTimer)
                restoreTimer = setTimeout(() => {
                    if (!disposed) socket.connect()
                }, delay)
                return
            }
            // 끝난 방(재시작 뒤 finish 화면 재접속 등): 결과는 Spring 에 있으므로 내 밥약으로 보낸다
            // (contracts/socket-followups.md §3)
            // Socket 이 두 번 재시작돼 표시가 사라지면 finish 화면 재접속은 Forbidden 으로 온다(같은 처리, 권장 보완)
            const finishedForbidden =
                stageRef.current === 'finish' &&
                /not a room member/i.test(err?.message ?? '')
            if (err?.data?.reason === 'room-finished' || finishedForbidden) {
                socket.disconnect()
                navigate('/meeting', { replace: true })
                return
            }
            setConnectionFailed(true)
            // 만료된 토큰으로 거절됐으면 갱신한 뒤 한 번 다시 붙는다. 소켓은 새로 만들지 않고,
            // auth 함수가 새 토큰을 읽는다(ST-02). 미들웨어 거절은 socket.io 가 스스로 다시 붙지 않는다.
            const token = useAuthStore.getState().accessToken
            const expiring = Boolean(token && isTokenExpiring(token))
            setConnectionDenied(isDeniedConnectError(err?.message, expiring))
            if (token && expiring)
                refresh()
                    .then(() => {
                        if (disposed) return
                        if (!socket.connected && !socket.active)
                            socket.connect()
                    })
                    .catch(() => {})
        })
        on('connect', () => {
            freshConnectRef.current = true
            restoreRetries = 0
            setConnectionFailed(false)
            setConnectionDenied(false)
        })
        // 연결 상태(ST-03·ST-04). 위 connect·connect_error 처리 뒤에 돈다
        let everConnected = false
        let hadOutage = false
        // 끊긴 시각. 띠가 뜨기 전(0.8초 안)에 다시 붙었으면 '다시 연결됐어요'도 보이지 않는다
        let outageAt = 0
        let serverDrops = 0
        let stableTimer: ReturnType<typeof setTimeout> | undefined
        let backTimer: ReturnType<typeof setTimeout> | undefined
        let alive = true
        offs.push(() => {
            alive = false
            clearTimeout(stableTimer)
            clearTimeout(backTimer)
        })
        on('connect', () => {
            setOnline(true)
            setEverOnline(true)
            setRetrying(false)
            if (hadOutage && Date.now() - outageAt >= BANNER_DELAY_MS) {
                // 서버는 연결되자마자 방 상태(단계·선택·참가자·채팅)를 다시 보낸다. 화면은 그 값으로 맞춘다
                setBackOnline(true)
                clearTimeout(backTimer)
                backTimer = setTimeout(() => setBackOnline(false), 2000)
            }
            everConnected = true
            hadOutage = false
            clearTimeout(stableTimer)
            stableTimer = setTimeout(() => {
                serverDrops = 0
            }, STABLE_CONNECTION_MS)
        })
        on('disconnect', (reason?: string) => {
            setOnline(false)
            setBackOnline(false)
            clearTimeout(stableTimer)
            // 우리가 끊은 것(나가기·다시 검색하기)은 알리지 않는다
            if (reason === 'io client disconnect') return
            hadOutage = true
            outageAt = Date.now()
            // 망 끊김·서버 재시작은 socket.io 가 스스로 다시 붙는다
            if (reason !== 'io server disconnect') {
                setRetrying(true)
                return
            }
            // 서버가 끊은 연결은 아무도 다시 붙지 않아, 고른 값이 버퍼에만 쌓였다(ST-03). 우리가 붙는다
            serverDrops += 1
            if (serverDrops > SERVER_DROP_RETRY_MAX) {
                setRetrying(false)
                setConnectionFailed(true)
                return
            }
            setRetrying(true)
            const token = useAuthStore.getState().accessToken
            const ready =
                token && isTokenExpiring(token)
                    ? refresh().catch(() => undefined)
                    : Promise.resolve()
            void ready.then(() => {
                if (alive && socket.disconnected) socket.connect()
            })
        })
        on('connect_error', () => {
            setOnline(false)
            if (everConnected && !hadOutage) {
                hadOutage = true
                outageAt = Date.now()
            }
            // socket.io 가 다시 시도할 예정(active)이거나, restore-pending·만료 토큰 갱신 뒤 우리가 다시 붙을 예정이면
            // '다시 연결하는 중'. 그 밖의 거절만 '연결하지 못했어요'
            const token = useAuthStore.getState().accessToken
            setRetrying(
                Boolean(socket.active) ||
                    restoreScheduled ||
                    Boolean(token && isTokenExpiring(token))
            )
        })
        // 자동 재연결 횟수를 다 썼다
        const manager = socket.io as Socket['io'] | undefined
        const onGiveUp = () => {
            setRetrying(false)
            setConnectionFailed(true)
        }
        manager?.on?.('reconnect_failed', onGiveUp)
        offs.push(() => manager?.off?.('reconnect_failed', onGiveUp))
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
            const seq =
                typeof data?.stageSeq === 'number' ? data.stageSeq : undefined
            if (seq !== undefined) {
                const known = stageSeqRef.current
                // 늦게 온 옛 전환만 버린다. 연결 뒤 첫 상태와 서버가 다시 보낸 상태(snapshot)는 지금 값이다
                const authoritative =
                    freshConnectRef.current || data.snapshot === true
                freshConnectRef.current = false
                if (seq < known && !authoritative) return
                setStageTimer(toStageTimer(data, data.stage))
                // 다시 보낸 같은 단계(sync-room·거절 뒤 상태)는 화면을 그대로 둔다. 준비 표시도 풀지 않는다
                if (
                    data.snapshot === true &&
                    seq === known &&
                    data.stage === stageRef.current
                )
                    return
                if (known > 0 && seq > known + 1) socket.emit('sync-room')
                stageSeqRef.current = seq
                setStageSeq(seq)
            } else {
                setStageTimer(null)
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
        // 방이 자동 할당되었을 때, URL을 갱신하여 roomId를 반영
        on('room-assigned', (data: { roomId: string }) => {
            if (!roomId && data?.roomId) {
                navigate(`/${matchType}/${stage}/${data.roomId}`, {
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
                const data =
                    event && 'finalState' in event ? event.finalState : event
                setFinalState(data)
                // 빈 값(제외 메뉴 없음, 날짜 미정)은 태그·토스트에 넣지 않는다(N2).
                const excludeMenu = data?.excludeMenu
                    ?.map(menu => menu.label)
                    .filter(Boolean)
                // 태그·토스트는 서버가 준 글자(사용자 검색어, 사용자가 쓴 식당 이름)를 쓴다(C-KP1)
                const location = data?.location?.label || undefined
                const menu = data?.menu?.label || undefined
                const restaurant = data?.restaurant?.label || undefined
                // 초대방에서 정한 날짜(N3). Socket 은 'YYYY-MM-DD' 또는 'YY. MM. DD'를 준다(17번 N4).
                const date = formatRoomDate(data?.date)
                setFinalStateMessage({
                    date,
                    'exclude-menu': excludeMenu?.length
                        ? excludeMenu
                        : undefined,
                    location,
                    menu,
                    restaurant
                })
            }
        )
        // 자식 화면의 effect(같은 커밋에서 먼저 실행)와 위 리스너가 모두 붙은 뒤에 연결한다.
        // 소켓마다 처음 한 번만 연결한다. matchType 만 바뀌면 이 effect 가 아직 state 에 남은 옛 소켓
        // (생성 effect 가 방금 close 한 것)으로 다시 돌아, 닫은 소켓을 다시 붙이게 된다(#78 리뷰 minor).
        // 그 뒤 재연결은 socket.io 와 restore-pending 처리, reconnect() 가 맡는다.
        if (!firstConnected.has(socket)) {
            firstConnected.add(socket)
            if (socket.disconnected) socket.connect()
        }
        return () => {
            offs.forEach(off => off())
        }
    }, [socket, matchType])

    // useEffect(() => {
    //     if (finalState) {
    //         const excludeMenu = finalState.finalState?.excludeMenu?.map(
    //             menu => menu.label
    //         )
    //         const location = finalState.finalState?.location?.address
    //         const menu = finalState.finalState?.menu?.label
    //         const restaurant = finalState.finalState?.restaurant?.place_name
    //         setFinalStateMessage({
    //             excludeMenu,
    //             location,
    //             menu,
    //             restaurant
    //         })
    //     }
    // }, [finalState])

    const linkState: RoomLinkState =
        connectionFailed && connectionDenied
            ? 'denied'
            : online
              ? backOnline
                  ? 'back'
                  : 'online'
              : retrying
                ? everOnline
                    ? 'retrying'
                    : 'connecting'
                : connectionFailed
                  ? 'lost'
                  : socket
                    ? 'connecting'
                    : 'online'
    const locked = Boolean(socket) && !online && stage !== 'finish'
    // '다시 시도': 자동 재연결을 다 쓴 뒤나 서버가 거절한 뒤 한 번 더 붙는다
    const retryConnection = () => {
        if (!socket) return
        setConnectionFailed(false)
        setRetrying(true)
        socket.connect()
    }
    const reconnect = () => {
        if (!socket) return
        socket.disconnect()
        socket.connect()
    }
    // 번호는 ref 로 읽으므로 한 번만 만든다(화면 effect 의 의존값이 바뀌지 않게)
    const withSeq = useCallback(
        <T extends object>(payload: T): T & { stageSeq?: number } =>
            stageSeqRef.current > 0
                ? { ...payload, stageSeq: stageSeqRef.current }
                : payload,
        []
    )
    const extendStage = () => {
        socket?.emit('extend-stage', withSeq({}))
    }
    const recoordinate = (target: string) => {
        socket?.emit('recoordinate', withSeq({ stage: target }))
    }
    const rerollMenu = () => {
        socket?.emit('reroll-menu', withSeq({}))
    }

    return (
        <SocketContext.Provider
            value={{
                socket,
                roomId,
                chatMessages,
                initialState,
                setInitialState,
                categories,
                participants,
                setParticipants,
                readyCount,
                participantCount,
                stage,
                matchType: matchType as 'announcement' | 'invitation',
                setStage,
                setReadyCount,
                setParticipantCount,
                isSelfReady,
                setIsSelfReady,
                finalState,
                setFinalState,
                finalStateMessage,
                dateSelections,
                timeSelections,
                locationInitial,
                meetingAtInitial,
                notice,
                stageBanner,
                reconnect,
                stageSeq,
                stageTimer,
                withSeq,
                extendStage,
                recoordinate,
                rerollMenu
            }}>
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
            <ActionToast
                message={notice}
                onClose={() => setNotice(null)}
                durationMs={5000}
            />
        </SocketContext.Provider>
    )
}
