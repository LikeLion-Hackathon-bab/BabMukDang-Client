import { FROM_MATCHING } from './sendFlow'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GROUP_INVITEE_MAX, GROUP_INVITEE_MIN } from '@/apis/invitation'
import { FriendCard } from './InvitationFriendCard'
import { FilterList } from '@/components/shared/FilterList'
import { EmptyState } from '@/components/shared/EmptyState'
import { SearchInput } from '@/components/shared/SearchInput'
import { INVITATION_FILTER_LIST } from '@/constants/filters'
import { buttonClass } from '@/components/shared/buttonStyle'
import { sameNameIds } from '@/lib/memberTag'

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
    // 그룹 초대(TimeToEat #399): 친구 2~5명을 골라 한 번에 보낸다
    const [picking, setPicking] = useState(false)
    const [picked, setPicked] = useState<number[]>([])
    const navigate = useNavigate()
    // 다 찬 뒤 또 누르면 아무 반응이 없어 고장처럼 보였다. 아래 안내 줄에 까닭을 알린다(C-QA8)
    const [limitHit, setLimitHit] = useState(false)
    const toggle = (id: number) => {
        const full = !picked.includes(id) && picked.length >= GROUP_INVITEE_MAX
        setLimitHit(full)
        if (full) return
        // 한도는 갱신 안에서도 지킨다(빠른 연타로 이전 값이 남아도 넘지 않게)
        setPicked(list =>
            list.includes(id)
                ? list.filter(x => x !== id)
                : list.length >= GROUP_INVITEE_MAX
                  ? list
                  : [...list, id]
        )
    }
    const canSend =
        picked.length >= GROUP_INVITEE_MIN && picked.length <= GROUP_INVITEE_MAX
    const keyword = search.trim()
    const visibleFriends = friendList
        .filter(friend => friend.userName.includes(keyword))
        .filter(friend =>
            activeFilter.key === 'all'
                ? true
                : friend.hungry === (activeFilter.key === 'hungry')
        )
    // 이름이 같은 친구는 구분 번호를 붙인다(A-07). 검색으로 한 명만 보여도 전체 목록 기준으로 붙여 번호가 들쭉날쭉하지 않게
    const sameName = sameNameIds(
        friendList.map(f => ({ id: f.memberId, name: f.userName }))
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
                <div className="flex flex-row items-center justify-between">
                    <span className="text-title2-bold text-gray-8">
                        친구 목록
                    </span>
                    {friendList.some(f => f.memberId > 0) && (
                        <button
                            type="button"
                            aria-pressed={picking}
                            onClick={() => {
                                setPicking(p => !p)
                                setPicked([])
                                setLimitHit(false)
                            }}
                            className="text-body2-semibold text-primary-700 bg-primary-100 rounded-8 min-h-44 px-12">
                            {picking ? '고르기 그만' : '여러 명 함께 초대'}
                        </button>
                    )}
                </div>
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
                        <EmptyState
                            size="inline"
                            className="py-24"
                            title={emptyText}
                        />
                    ) : (
                        visibleFriends.map(friend => (
                            <FriendCard
                                friend={friend}
                                key={friend.memberId}
                                picking={picking}
                                picked={picked.includes(friend.memberId)}
                                onPick={() => toggle(friend.memberId)}
                                showTag={sameName.has(String(friend.memberId))}
                            />
                        ))
                    )}
                </div>
            </div>
            {picking && (
                // 아래 내비 높이만큼은 <main> 아래 여백이 이미 비워 둔다. bottom-70 을 더하면 그만큼 떠서
                // 목록 끝까지 내려도 마지막 친구가 이 막대 밑에 가렸다(C-03). 여백 바로 위(bottom-0)에 붙인다.
                <div className="bg-gray-1 sticky bottom-0 flex flex-col gap-6 py-8">
                    <p
                        role="status"
                        className="text-caption-medium text-gray-6 text-center">
                        {limitHit
                            ? `${GROUP_INVITEE_MAX}명까지만 고를 수 있어요. 다른 친구를 빼고 골라 주세요.`
                            : `${picked.length}명 골랐어요 · ${GROUP_INVITEE_MIN}~${GROUP_INVITEE_MAX}명까지 함께 초대할 수 있어요`}
                    </p>
                    <button
                        type="button"
                        disabled={!canSend}
                        onClick={() =>
                            navigate(
                                `/send-group-invitation?to=${picked.join(',')}`,
                                { state: FROM_MATCHING }
                            )
                        }
                        className={buttonClass({ size: 'lg', off: !canSend })}>
                        {picked.length}명에게 그룹 초대장 쓰기
                    </button>
                </div>
            )}
        </div>
    )
}
