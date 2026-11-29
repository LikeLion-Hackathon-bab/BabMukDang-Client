import { client } from './client'
import { BaseResponse } from './dto'

export interface MeetingParticipant {
    userId: number
    name: string
    // 사진이 없는 회원은 키가 빠진다(Spring ApiResponse NON_NULL)
    profileImageUrl?: string | null
}

export interface MeetingResponse {
    id: number
    participants: MeetingParticipant[]
    location: string
    time: string
    restaurant: string
    isCompleted: boolean
    restaurantType: string
    // 공고·초대 밥약 구분과 상세 경로(contracts/invitation-result.md §3). 옛 서버에는 없다.
    // INVITATION_GROUP: 그룹 초대 밥약(TimeToEat #399, 상세 /meetings/invitation-groups/{id})
    type?: 'ANNOUNCEMENT' | 'INVITATION' | 'INVITATION_GROUP'
    detailPath?: string
}

// 목록 key·상세 조회용 식별자. 공고와 초대가 같은 id를 쓸 수 있어 type을 붙인다.
export const meetingKey = (meeting: Pick<MeetingResponse, 'id' | 'type'>) =>
    `${meeting.type ?? 'ANNOUNCEMENT'}:${meeting.id}`

// 상세: detailPath(예: /meetings/invitations/37)를 그대로 쓰고, 없으면(옛 서버) 공고 경로
export const getMeetingDetail = async (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>
): Promise<MeetingResponse> => {
    const path = meeting.detailPath?.startsWith('/meetings/')
        ? meeting.detailPath
        : `/meetings/${meeting.id}`
    const response = await client.get<BaseResponse<MeetingResponse>>(
        `${import.meta.env.VITE_BASE_API_URL}${path}`
    )
    return response.data.data
}

export const getMeetings = async (): Promise<
    BaseResponse<MeetingResponse[]>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/meetings`
    )
    return res.data
}

export const getMeeting = async (id: number): Promise<MeetingResponse> => {
    const response = await client.get<BaseResponse<MeetingResponse>>(
        `${import.meta.env.VITE_BASE_API_URL}/meetings/${id}`
    )
    return response.data.data
}
