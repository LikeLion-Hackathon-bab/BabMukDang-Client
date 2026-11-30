/** 친구 프로필로 갈 때 넘기는 이름·사진(친구가 아니면 프로필 상세를 못 받을 수 있어서) */
export type FriendProfileLinkState = {
    nickname: string
    profileImageUrl: string | null
}

export const friendProfilePath = (memberId: number) =>
    `/friend-profile?memberId=${memberId}`
