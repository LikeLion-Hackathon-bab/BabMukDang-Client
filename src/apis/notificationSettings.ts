import { client } from './client'
import type { BaseResponse } from './dto'

// Spring GET/PATCH /notifications/settings (TimeToEat#323). 끄면 푸시만 막고 알림함에는 그대로 쌓인다.
export interface NotificationSettings {
    pushEnabled: boolean
    activity: boolean
    meal: boolean
    benefit: boolean
    news: boolean
    quietEnabled: boolean
    quietStart: string // "HH:mm" KST
    quietEnd: string
}

export type NotificationSettingsPatch = Partial<NotificationSettings>

const base = () => `${import.meta.env.VITE_BASE_API_URL}/notifications/settings`

export const getNotificationSettings =
    async (): Promise<NotificationSettings> => {
        const res = await client.get<BaseResponse<NotificationSettings>>(base())
        return res.data.data
    }

export const updateNotificationSettings = async (
    patch: NotificationSettingsPatch
): Promise<NotificationSettings> => {
    const res = await client.patch<BaseResponse<NotificationSettings>>(
        base(),
        patch
    )
    return res.data.data
}

// 광고성 알림 수신 동의는 약관 동의 기능이 가진다(GET/POST /members/me/agreements, MARKETING 항목).
// API·타입은 apis/terms.ts 하나만 쓴다.
