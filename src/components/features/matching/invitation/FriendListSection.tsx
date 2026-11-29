import { useState } from 'react'
import { FriendCard } from './InvitationFriendCard'
import { FilterList, SearchInput } from '@/components'
import { INVITATION_FILTER_LIST } from '@/constants/filters'

type Friend = {
    memberId: number
    userName: string
    profileImageUrl: string
    hungry: boolean
    label: string
}

export function FriendListSection({ friendList }: { friendList: Friend[] }) {
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(INVITATION_FILTER_LIST[0])
    const [search, handleSearch] = useState('')
    const keyword = search.trim()
    const visibleFriends = friendList
        .filter(friend => friend.userName.includes(keyword))
        .filter(friend =>
            activeFilter.key === 'all'
                ? true
                : friend.hungry === (activeFilter.key === 'hungry')
        )
    // 빈 상태 문구(15번 검증 결함 5)
    const emptyText =
        friendList.length === 0
            ? '아직 친구가 없어요.'
            : keyword
              ? '검색 결과가 없어요.'
              : `${activeFilter.label} 친구가 없어요.`
    return (
        <div className="flex w-full flex-col gap-16">
            <div className="flex flex-col gap-16">
                <span className="text-title2-bold text-gray-8">친구 목록</span>
                <SearchInput
                    handleSearch={handleSearch}
                    placeholder="친구 검색하기"
                />
            </div>
            <div className="flex flex-col gap-12">
                <FilterList
                    filterList={INVITATION_FILTER_LIST}
                    ariaLabel="친구 분류"
                    activeFilter={activeFilter}
                    setActiveFilter={setActiveFilter}
                    className="self-start"
                />
                <div className="flex flex-col gap-10">
                    {visibleFriends.length === 0 ? (
                        <p
                            role="status"
                            className="text-body2-medium text-gray-5 py-24 text-center">
                            {emptyText}
                        </p>
                    ) : (
                        visibleFriends.map(friend => (
                            <FriendCard
                                friend={friend}
                                key={friend.memberId}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
