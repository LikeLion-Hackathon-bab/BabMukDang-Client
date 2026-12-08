// 대기실 소켓이 주고받는 값의 모양과 useSocket() 이 돌려주는 값의 모양.
import type { Socket } from 'socket.io-client'
import type { MenuCategory } from '@/lib/menuCategories'
import type { PlaceRef } from '@/lib/placeRef'
import type { StageTimer } from '@/lib/stageTimer'

export interface ChatMessageDto {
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
export type Category = MenuCategory
export interface Participant {
    userId: string
    username: string
    userProfileImageURL: string
    ready: boolean
}
export type DateSelection = { userId: string; dates: string[] }
export type TimeSelection = { userId: string; times: string[] }
// 장소 후보(C-KP1). 서버는 카카오 이름·좌표를 갖고 있지 않다. 화면이 ref 로 다시 찾는다
export type Candidate = {
    id: string
    label: string
    ref: PlaceRef
    placeType?: { key?: string; label?: string }
    selectedUsers?: string[]
    isSelected?: boolean
}
export type Place = {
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
export type StageData =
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
export type FinalState = {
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
// 태그·토스트에 쓰는 확정 값 글자
export type FinalStateMessage = {
    date?: string
    location?: string
    'exclude-menu'?: string[]
    menu?: string
    restaurant?: string
}

export type SocketContextValue = {
    socket: Socket | null
    // 소켓이 붙어 있는지. 바뀌면 socket.connected 를 그리는 화면(준비 버튼 회색, DS-5)도 다시 그린다
    connected: boolean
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
    finalStateMessage: FinalStateMessage
    dateSelections: DateSelection[]
    timeSelections: TimeSelection[]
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
}
