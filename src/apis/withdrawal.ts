import { client } from './client'
import { BaseResponse } from './dto'

/** 탈퇴하면 사라지거나 정리되는 것. reauthRequired 면 다시 로그인한 뒤에만 탈퇴할 수 있다. */
export interface WithdrawalPreview {
    reauthRequired: boolean
    demoAccount: boolean
    articles: number
    openPosts: number
    joinedRooms: number
    upcomingMeetings: number
    unusedCoupons: number
    friends: number
}

export const WITHDRAWAL_REASONS = [
    { code: 'NOT_USED', label: '잘 안 쓰게 돼요' },
    { code: 'NO_FRIENDS', label: '함께 쓸 친구가 없어요' },
    { code: 'INCONVENIENT', label: '쓰기 불편해요' },
    { code: 'PRIVACY', label: '개인정보가 걱정돼요' },
    { code: 'NEW_ACCOUNT', label: '다른 계정으로 다시 가입할래요' },
    { code: 'OTHER', label: '기타' }
] as const
export type WithdrawalReason = (typeof WITHDRAWAL_REASONS)[number]['code']

export const getWithdrawalPreview = async (): Promise<
    BaseResponse<WithdrawalPreview>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/withdrawal`
    )
    return res.data
}

export const withdraw = async (reason?: WithdrawalReason): Promise<void> => {
    await client.delete(`${import.meta.env.VITE_BASE_API_URL}/members/me`, {
        data: { confirmed: true, reason },
        // 응답을 놓친 재시도가 '이미 탈퇴됨'을 받으면 화면이 탈퇴 완료로 처리한다
        handlesWithdrawn: true
    })
}
