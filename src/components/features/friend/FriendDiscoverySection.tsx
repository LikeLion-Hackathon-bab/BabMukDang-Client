import { Link } from 'react-router-dom'

import { SearchIcon } from '@/assets/icons'
import { Avatar } from '@/components/shared/Avatar'
import { mutualFriendText } from '@/lib/friendRequestCopy'
import { MemberTag } from '@/components/shared/MemberTag'
import {
    useFriendRequestCount,
    useFriendSuggestions
} from '@/query/friendsQuery'
import { RelationButtons } from './RelationButtons'
import { friendProfilePath, type FriendProfileLinkState } from './friendLinks'

// 친구 목록 위: '친구 찾기'·'받은 요청 N' 바로가기와 알 수도 있는 친구(추천) 가로 목록.
// 추천이 없거나 못 받으면 추천 영역은 그리지 않는다(친구 목록이 먼저다).
export function FriendDiscoverySection() {
    const count = useFriendRequestCount()
    const received = count.data?.data?.received ?? 0
    return (
        <div className="flex w-full flex-col gap-16">
            <nav
                aria-label="친구 찾기와 친구 요청"
                className="flex gap-8">
                <Link
                    to="/members/search"
                    className="rounded-12 text-body2-semibold text-gray-8 flex min-h-44 flex-1 items-center justify-center gap-6 bg-white px-12">
                    <SearchIcon aria-hidden="true" />
                    친구 찾기
                </Link>
                <Link
                    to="/friends/requests"
                    aria-label={
                        received > 0
                            ? `받은 친구 요청 ${received}개`
                            : '받은 친구 요청'
                    }
                    className="rounded-12 text-body2-semibold text-gray-8 flex min-h-44 flex-1 items-center justify-center gap-6 bg-white px-12">
                    받은 요청
                    {received > 0 && (
                        <span className="bg-primary-700 text-caption-medium flex h-20 min-w-20 items-center justify-center rounded-full px-6 leading-none text-white">
                            {received > 99 ? '99+' : received}
                        </span>
                    )}
                </Link>
            </nav>
            <FriendSuggestions />
        </div>
    )
}

function FriendSuggestions() {
    const { data } = useFriendSuggestions()
    const list = data?.data ?? []
    if (!Array.isArray(list) || list.length === 0) return null
    return (
        <section
            aria-labelledby="friend-suggestions-title"
            className="flex flex-col gap-12">
            <h2
                id="friend-suggestions-title"
                className="text-title2-bold text-gray-8">
                알 수도 있는 친구
            </h2>
            <ul className="-mx-20 flex snap-x gap-10 overflow-x-auto px-20 pb-4">
                {list.map(member => {
                    const state: FriendProfileLinkState = {
                        nickname: member.nickname,
                        profileImageUrl: member.profileImageUrl
                    }
                    return (
                        <li
                            key={member.memberId}
                            className="rounded-12 flex w-140 shrink-0 snap-start flex-col items-center gap-8 bg-white px-12 py-14">
                            <Link
                                to={friendProfilePath(member.memberId)}
                                state={state}
                                aria-label={`${member.nickname} 프로필 보기`}
                                className="flex w-full flex-col items-center gap-6">
                                <Avatar
                                    url={member.profileImageUrl}
                                    name={member.nickname}
                                    className="size-56"
                                />
                                <span className="text-body2-semibold w-full truncate text-center text-black">
                                    {member.nickname}
                                </span>
                                <MemberTag memberId={member.memberId} />
                                <span className="text-caption-regular text-gray-5">
                                    {mutualFriendText(
                                        member.mutualFriendCount
                                    ) || ' '}
                                </span>
                            </Link>
                            <RelationButtons
                                memberId={member.memberId}
                                nickname={member.nickname}
                                relation={member.relation}
                                requestId={member.requestId}
                            />
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
