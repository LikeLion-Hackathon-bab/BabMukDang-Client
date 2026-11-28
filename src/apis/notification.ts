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
}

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
