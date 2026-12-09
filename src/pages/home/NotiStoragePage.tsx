import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { client } from '@/apis/client'
import type { BaseResponse } from '@/apis/dto'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { pollWhileOnline } from '@/lib/networkStatus'

import { useBottomNav, useHeader } from '@/hooks'
import { TabHeader, FilterList } from '@/components'
import { LOCAL_NEWS_FILTER_LIST } from '@/constants/filters'
import {
    NotificationFeed,
    LocalNewsFeed,
    WaitingRoomList,
    PushOptInCard,
    roomsWithoutNotification,
    type WaitingRoom
} from '@/components/features/notification'
import { getNotifications } from '@/apis/notification'
import { NotiEmptyState } from '@/components/features/home/noti/NotiEmptyState'
import { FINISHED_ROOM_NOTICE } from '@/components/features/notification/useOpenNotification'
import { apiErrorOf } from '@/lib/serverCopy'
import { enterRoomPath } from '@/apis/invitation'
import { activeRoomsOf } from '@/lib/activeRooms'
import {
    LoadingSkeleton,
    NotificationRowSkeleton
} from '@/components/shared/Skeleton'
import { EmptyState } from '@/components/shared/EmptyState'

const isFinishedRoom = (e: unknown) =>
    [404, 409, 410].includes(apiErrorOf(e).status ?? 0)

export function NotiStoragePage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    // 홈 띠에서 여러 대기실을 고르러 오면(?rooms=1) 진행 중인 대기실을 알림보다 먼저,
    // 알림 카드와 겹치는 방도 빼지 않고 모두 보인다
    const [searchParams] = useSearchParams()
    const focusRooms = searchParams.get('rooms') === '1'

    // 헤더 관련
    const { resetHeader, setTitle, showCenterElement } = useHeader()
    // 시안 1232:25612·25287·25503·25679 의 알림 화면은 뒤로 가기가 있는 하위 화면이라 하단 내비가 없다.
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const [tab, setTab] = useState<'noti' | 'local'>('noti')
    const tabs = [
        { key: 'noti', label: '알림' },
        { key: 'local', label: '동네소식' }
    ]
    useEffect(() => {
        showCenterElement()
        setTitle('알림')
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])

    // 대기실은 입장 API(enter)를 먼저 불러야 열린다(useOpenNotification 과 같은 순서).
    const enter = useMutation({
        mutationFn: async (room: WaitingRoom) => {
            await client.post(
                `${import.meta.env.VITE_BASE_API_URL}/${enterRoomPath(room.kind, room.id)}`
            )
            return room
        },
        onSuccess: room => navigate(`/${room.kind}/waiting/${room.id}`),
        // 끝난 대기실(404·409·410)은 다시 눌러도 열리지 않는다. 알림에서 열 때와 같이
        // 내 밥약으로 보내고 이유를 알려 준다(CE-17).
        onError: e => {
            if (isFinishedRoom(e)) {
                queryClient.invalidateQueries({ queryKey: ['waiting-rooms'] })
                navigate('/meeting', {
                    state: { notice: FINISHED_ROOM_NOTICE }
                })
            }
        }
    })
    const rooms = useQuery({
        queryKey: ['waiting-rooms'],
        queryFn: async () =>
            (
                await client.get<
                    BaseResponse<{ id: number; location: string }[]>
                >(`${import.meta.env.VITE_BASE_API_URL}/meetings/rooms`)
            ).data.data,
        refetchInterval: pollWhileOnline(5000)
    })
    const invitations = useQuery({
        queryKey: ['accepted-invitation-rooms'],
        queryFn: async () =>
            (
                await client.get<BaseResponse<number[]>>(
                    `${import.meta.env.VITE_BASE_API_URL}/invitations/accepted`
                )
            ).data.data,
        refetchInterval: pollWhileOnline(5000)
    })
    // 확정된 그룹 초대 대기실(TimeToEat #399). 방 id 는 g+그룹 id
    const groupRooms = useQuery({
        queryKey: ['invitation-group-rooms'],
        queryFn: async () =>
            (
                await client.get<BaseResponse<number[]>>(
                    `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/rooms`
                )
            ).data.data,
        refetchInterval: pollWhileOnline(5000)
    })
    // NotificationFeed 와 같은 키라 요청이 하나로 합쳐진다. 빈 상태를 한 화면으로 모으는 데만 쓴다.
    const alarms = useQuery({
        queryKey: ['notifications', 'ALARM'],
        queryFn: () => getNotifications('ALARM'),
        refetchInterval: pollWhileOnline(5000)
    })
    const noAlarms = alarms.isSuccess && (alarms.data ?? []).length === 0
    const noRooms =
        rooms.isSuccess &&
        (rooms.data ?? []).length === 0 &&
        invitations.isSuccess &&
        (invitations.data ?? []).length === 0 &&
        (groupRooms.data ?? []).length === 0
    const allEmpty = noAlarms && noRooms
    const waitingRooms: WaitingRoom[] = activeRoomsOf(
        invitations.data,
        groupRooms.data,
        rooms.data
    )
    // 동네 소식이 하나도 없으면 시안 1232:25503 처럼 필터 칩 없이 빈 상태만 보인다.
    // 분류별로 비었을 때는 칩을 남겨 다른 분류로 옮겨 갈 수 있게 한다.
    const allLocalNews = useQuery({
        queryKey: ['notifications', 'LOCAL_NEWS', 'all'],
        queryFn: () => getNotifications('LOCAL_NEWS'),
        enabled: tab === 'local'
    })
    const noLocalNews =
        allLocalNews.isSuccess && (allLocalNews.data ?? []).length === 0
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(LOCAL_NEWS_FILTER_LIST[0])

    const roomsSection = (
        <div className="flex flex-col">
            {(invitations.isError || rooms.isError) && (
                <button
                    type="button"
                    className="min-h-44 px-20 text-left"
                    onClick={() => {
                        invitations.refetch()
                        rooms.refetch()
                    }}>
                    대기실 목록을 불러오지 못했어요. 다시 불러오기
                </button>
            )}
            {enter.isError && !isFinishedRoom(enter.error) && (
                <p
                    role="alert"
                    className="px-20 py-8">
                    대기실을 열지 못했어요. 잠시 후 다시 눌러 주세요.
                </p>
            )}
            <WaitingRoomList
                rooms={
                    focusRooms
                        ? waitingRooms
                        : roomsWithoutNotification(
                              waitingRooms,
                              alarms.data ?? []
                          )
                }
                disabled={enter.isPending}
                onEnter={room => enter.mutate(room)}
            />
        </div>
    )

    return (
        <div className="w-app absolute top-0 left-0 flex h-full flex-col">
            <TabHeader
                tabs={tabs}
                ariaLabel="알림 종류"
                activeTab={tab}
                onTabChange={tab => setTab(tab as 'noti' | 'local')}
            />
            {tab === 'noti' && (
                // 알림 종류별 끄기·방해 금지 시간(E2E-19)
                <div className="flex justify-end px-20">
                    <Link
                        to="/settings/notifications"
                        className="text-body2-medium text-gray-6 flex min-h-44 items-center underline-offset-2 hover:underline">
                        알림 설정
                    </Link>
                </div>
            )}
            {tab === 'noti' && !allEmpty && focusRooms && roomsSection}
            {tab === 'noti' && <PushOptInCard />}
            {tab === 'noti' && allEmpty && <NotiEmptyState />}
            {tab === 'noti' && !allEmpty && !noAlarms && <NotificationFeed />}
            {/* 알림은 없고 대기실만 있으면 알림 칸이 아무 말 없이 비어 있었다. 비었다고 알린다(C-UX7) */}
            {tab === 'noti' && !allEmpty && noAlarms && (
                <EmptyState
                    size="inline"
                    className="px-20 py-24"
                    title="도착한 알림이 없어요"
                />
            )}
            {tab === 'noti' && !allEmpty && !focusRooms && roomsSection}
            {tab === 'local' && noLocalNews && (
                <NotiEmptyState variant="local" />
            )}
            {/* 전체 소식을 받기 전에는 칩을 그리지 않는다(빈 상태로 바뀌며 칩이 깜빡이지 않게) */}
            {tab === 'local' && allLocalNews.isLoading && (
                <LoadingSkeleton
                    text="소식을 불러오는 중…"
                    className="pt-16">
                    <NotificationRowSkeleton />
                </LoadingSkeleton>
            )}
            {tab === 'local' && !allLocalNews.isLoading && !noLocalNews && (
                <>
                    <FilterList
                        filterList={LOCAL_NEWS_FILTER_LIST}
                        ariaLabel="동네소식 분류"
                        activeFilter={activeFilter}
                        setActiveFilter={setActiveFilter}
                        className="my-16 ml-18"
                    />
                    {/* 빈 상태는 시안 1232:25503 그래픽+문구(NotiEmptyState)로 (13번 검증 결함 2, F27) */}
                    <LocalNewsFeed filterKey={activeFilter.key} />
                </>
            )}
            {/* 하단 내비가 없으니 홈 표시줄(아이폰 아래 막대)에 마지막 카드가 붙지 않을 만큼만 띄운다 */}
            <div
                aria-hidden
                className="h-[max(1.5rem,env(safe-area-inset-bottom))] shrink-0"
            />
        </div>
    )
}
