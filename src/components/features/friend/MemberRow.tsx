import { useId } from 'react'
import { Link } from 'react-router-dom'

import type { MemberWithRelation } from '@/apis/friends'
import { Avatar } from '@/components/shared/Avatar'
import { MemberTag } from '@/components/shared/MemberTag'
import { mutualFriendText } from '@/lib/friendRequestCopy'
import { RelationButtons } from './RelationButtons'
import { friendProfilePath, type FriendProfileLinkState } from './friendLinks'

// 검색 결과·추천 한 줄: 사진·닉네임(프로필로)·함께 아는 친구 N명·관계 버튼.
// 동명이인은 사진·구분 번호(#1234)·함께 아는 친구 수로 구분해 보이게 한다(C-05). 모르는 사람을 찾는 화면이라 번호는 늘 붙인다.
export function MemberRow({ member }: { member: MemberWithRelation }) {
    const mutual = mutualFriendText(member.mutualFriendCount)
    const descId = useId()
    const state: FriendProfileLinkState = {
        nickname: member.nickname,
        profileImageUrl: member.profileImageUrl
    }
    return (
        <li className="border-gray-2 flex min-h-64 items-center gap-12 border-b px-20 py-8">
            <Link
                to={friendProfilePath(member.memberId)}
                state={state}
                aria-label={`${member.nickname} 프로필 보기`}
                aria-describedby={mutual ? descId : undefined}
                className="flex min-w-0 flex-1 items-center gap-12">
                <Avatar
                    url={member.profileImageUrl}
                    name={member.nickname}
                />
                <span className="flex min-w-0 flex-col">
                    <span className="text-body1-semibold flex min-w-0 flex-wrap items-baseline gap-x-4 text-black">
                        <span className="min-w-0 break-words">
                            {member.nickname}
                        </span>
                        <MemberTag memberId={member.memberId} />
                    </span>
                    {mutual && (
                        <span
                            id={descId}
                            className="text-caption-regular text-gray-5">
                            {mutual}
                        </span>
                    )}
                </span>
            </Link>
            <RelationButtons
                memberId={member.memberId}
                nickname={member.nickname}
                relation={member.relation}
                requestId={member.requestId}
                describedBy={mutual ? descId : undefined}
            />
        </li>
    )
}
