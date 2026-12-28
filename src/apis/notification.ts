import { client } from './client'
import type { BaseResponse } from './dto'

// 기획 문서 §14.4 NotificationCategory
export type NotificationCategory = 'ALARM' | 'LOCAL_NEWS'

// §14.3 동네 소식 다섯 분류
export type LocalNewsType =
    | 'SCHOOL_NEWS'
    | 'AREA_NEWS'
    | 'COMMERCIAL_NEWS'
    | 'DISCOUNT_NEWS'
    | 'MEAL_NEWS'

export interface NotificationItem {
    id: number
    category: NotificationCategory
    type: string
    title: string
    body: string
    url: string | null
    imageUrl: string | null
    period: string | null
    read: boolean
    createdAt: string
    // 동네 소식에 섞여 오는 사장님 가게 소식은 source 가 OWNER 다.
    // 알림 id 와 겹칠 수 있어 source+id 로 구분하고, 읽음·지우기 API 를 부르지 않는다.
    source?: LocalNewsSource
    merchantName?: string | null
    kakaoPlaceUrl?: string | null
}

export type LocalNewsSource = 'NOTICE' | 'OWNER'

export const localNewsKey = (item: Pick<NotificationItem, 'id' | 'source'>) =>
    `${item.source ?? 'NOTICE'}-${item.id}`

const base = () => `${import.meta.env.VITE_BASE_API_URL}/notifications`

export const getNotifications = async (
    category: NotificationCategory,
    newsTypes: LocalNewsType[] = []
): Promise<NotificationItem[]> => {
    const params = new URLSearchParams({ category })
    newsTypes.forEach(t => params.append('newsType', t))
    const res = await client.get<BaseResponse<NotificationItem[]>>(
        `${base()}?${params.toString()}`
    )
    return res.data.data ?? []
}

export const getUnreadNotificationCount = async (): Promise<number> => {
    const res = await client.get<BaseResponse<{ unread: number }>>(
        `${base()}/unread-count`
    )
    return res.data.data?.unread ?? 0
}

export const markNotificationRead = async (id: number): Promise<void> => {
    await client.patch(`${base()}/${id}/read`)
}

export const deleteNotification = async (id: number): Promise<void> => {
    await client.delete(`${base()}/${id}`)
}

// 내 ALARM 알림을 모두 읽음으로(계약 notification-types.md: PATCH /read-all → 204).
// upToId: 화면이 받은 목록의 가장 큰 id. 누르는 사이 새로 온 알림(화면에 없는 것)은 안 읽음으로 남긴다.
// read-all 이 아직 없는 서버(404·405)면 넘겨받은 안 읽은 알림을 하나씩 읽음 처리한다.
export const markAllNotificationsRead = async (
    unreadIds: number[],
    upToId?: number
): Promise<void> => {
    try {
        await client.patch(
            `${base()}/read-all`,
            null,
            upToId ? { params: { upToId } } : undefined
        )
    } catch (e) {
        const status = (e as { response?: { status?: number } }).response
            ?.status
        if (status !== 404 && status !== 405) throw e
        const results = await Promise.allSettled(
            unreadIds.map(id => markNotificationRead(id))
        )
        if (results.some(r => r.status === 'rejected'))
            throw new Error('일부 알림을 읽음으로 바꾸지 못했어요')
    }
}
