import { useQuery, useMutation } from '@tanstack/react-query'
import { client } from '@/apis/client'
import type { BaseResponse } from '@/apis/dto'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { TabHeader, FilterList } from '@/components'
import { LOCAL_NEWS_FILTER_LIST } from '@/constants/filters'
import {
    NotificationFeed,
    LocalNewsFeed
} from '@/components/features/notification'
import { getNotifications } from '@/apis/notification'
import { NotiEmptyState } from '@/components/features/home/noti/NotiEmptyState'

export function NotiStoragePage() {
    const navigate = useNavigate()

    // 헤더 관련
    const { resetHeader, setTitle, showCenterElement } = useHeader()
    const [tab, setTab] = useState<'noti' | 'local'>('noti')
    const tabs = [
        { key: 'noti', label: '알림' },
        { key: 'local', label: '동네소식' }
    ]
    useEffect(() => {
        showCenterElement()
        setTitle('알림')
        return () => {
            resetHeader()
        }
    }, [])

    const entry = useMutation({
        mutationFn: async (id: number) => {
            await client.post(
                `${import.meta.env.VITE_BASE_API_URL}/meetings/rooms/${id}/enter`
            )
            return id
        },
        onSuccess: id => navigate('/announcement/waiting/' + id)
    })
    const enterInvite = useMutation({
        mutationFn: async (id: number) => {
            await client.post(
                `${import.meta.env.VITE_BASE_API_URL}/invitations/${id}/enter`
            )
            return id
        },
        onSuccess: id => navigate('/invitation/waiting/' + id)
    })
    const rooms = useQuery({
        queryKey: ['waiting-rooms'],
        queryFn: async () =>
            (
                await client.get<
                    BaseResponse<{ id: number; location: string }[]>
                >(`${import.meta.env.VITE_BASE_API_URL}/meetings/rooms`)
            ).data.data,
        refetchInterval: 5000
    })
    const invitations = useQuery({
        queryKey: ['accepted-invitation-rooms'],
        queryFn: async () =>
            (
                await client.get<BaseResponse<number[]>>(
                    `${import.meta.env.VITE_BASE_API_URL}/invitations/accepted`
                )
            ).data.data,
        refetchInterval: 5000
    })
    // NotificationFeed 와 같은 키라 요청이 하나로 합쳐진다. 빈 상태를 한 화면으로 모으는 데만 쓴다.
    const alarms = useQuery({
        queryKey: ['notifications', 'ALARM'],
        queryFn: () => getNotifications('ALARM'),
        refetchInterval: 5000
    })
    const noAlarms = alarms.isSuccess && (alarms.data ?? []).length === 0
    const noRooms =
        rooms.isSuccess &&
        (rooms.data ?? []).length === 0 &&
        invitations.isSuccess &&
        (invitations.data ?? []).length === 0
    const allEmpty = noAlarms && noRooms
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(LOCAL_NEWS_FILTER_LIST[0])

    return (
        <div className="absolute top-0 left-0 flex h-full w-screen flex-col">
            <TabHeader
                tabs={tabs}
                ariaLabel="알림 종류"
                activeTab={tab}
                onTabChange={tab => setTab(tab as 'noti' | 'local')}
            />
            {tab === 'noti' && allEmpty && <NotiEmptyState />}
            {tab === 'noti' && !allEmpty && !noAlarms && <NotificationFeed />}
            {tab === 'noti' && !allEmpty && (
                <div className="mt-12 flex flex-col gap-12 px-20">
                    {invitations.isError && (
                        <button onClick={() => invitations.refetch()}>
                            초대 알림 다시 불러오기
                        </button>
                    )}
                    {enterInvite.isError && (
                        <p role="alert">
                            초대 대기실을 열지 못했어요. 다시 눌러 주세요.
                        </p>
                    )}
                    {invitations.data?.map(id => (
                        <button
                            key={id}
                            className="rounded-12 bg-white p-16"
                            disabled={enterInvite.isPending}
                            onClick={() => enterInvite.mutate(id)}>
                            초대 대기실 입장 · {id}
                        </button>
                    ))}
                    {rooms.isLoading && <p>알림을 불러오는 중…</p>}
                    {rooms.isError && (
                        <button onClick={() => rooms.refetch()}>
                            알림 다시 불러오기
                        </button>
                    )}
                    {entry.isError && (
                        <p role="alert">
                            대기실을 열지 못했어요. 다시 눌러 주세요.
                        </p>
                    )}
                    {rooms.data?.map(room => (
                        <button
                            key={room.id}
                            className="rounded-12 bg-white p-16 text-left"
                            disabled={entry.isPending}
                            onClick={() => entry.mutate(room.id)}>
                            {room.location} 공고 대기실 입장
                        </button>
                    ))}
                </div>
            )}
            {tab === 'local' && (
                <>
                    <FilterList
                        filterList={LOCAL_NEWS_FILTER_LIST}
                        ariaLabel="동네소식 분류"
                        activeFilter={activeFilter}
                        setActiveFilter={setActiveFilter}
                        className="my-16 ml-18"
                    />
                    <LocalNewsFeed
                        filterKey={activeFilter.key}
                        emptyText={`${activeFilter.label}에 등록된 소식이 없어요.`}
                    />
                </>
            )}
        </div>
    )
}
