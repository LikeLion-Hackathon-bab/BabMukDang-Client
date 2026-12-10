import { useEffect, useId, useState } from 'react'

import { useHeader } from '@/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { MEMBER_SEARCH_MAX } from '@/apis/friends'
import { isSearchableQuery, useMemberSearch } from '@/query/friendsQuery'
import { MemberRow } from '@/components/features/friend'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { SearchIcon } from '@/assets/icons'
import { searchErrorMessage } from '@/lib/friendRequestCopy'
import { FriendInviteModal } from '@/components/modals/FriendInviteModal'
import { ModalTrigger } from '@/components/shared/ModalTrigger'
import { buttonClass } from '@/components/shared/buttonStyle'

// 검색 결과가 없을 때 여는 친구 초대 시트. 프로필 화면의 시트와 id 가 겹치지 않게 따로 둔다
const INVITE_SHEET_ID = 'member-search-invite-modal'

// 입력이 멈춘 뒤 이만큼 지나야 검색한다
export const SEARCH_DEBOUNCE_MS = 300

// 친구 찾기(/members/search): 이름 2~20자 → 300ms 뒤 검색. 키에 검색어가 있어 지금 검색어의 결과만 보인다.
export function MemberSearchPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('친구 찾기')
        return () => resetHeader()
    }, [setTitle, resetHeader])
    const inputId = useId()
    const hintId = useId()
    const [input, setInput] = useState('')
    const typed = input.trim()
    const q = useDebouncedValue(typed, SEARCH_DEBOUNCE_MS)
    const search = useMemberSearch(q)
    const results = search.data?.data ?? []

    let body: React.ReactNode
    if (typed.length === 0) body = <Hint text="이름으로 친구를 찾아보세요." />
    else if (typed.length < 2) body = <Hint text="2자 이상 입력해 주세요." />
    else if (!isSearchableQuery(q) || search.isLoading)
        body = <LoadingText text="검색하는 중…" />
    else if (search.isError && !search.data)
        body = (
            <LoadError
                text={searchErrorMessage(search.error)}
                onRetry={() => search.refetch()}
            />
        )
    // 결과가 없으면 막다른 길이 되지 않게 다음 할 일(이름 확인·초대 링크)을 준다(C-UX6)
    else if (results.length === 0) body = <NoResult query={q} />
    else
        body = (
            <ul aria-label={`'${q}' 검색 결과`}>
                {results.map(member => (
                    <MemberRow
                        key={member.memberId}
                        member={member}
                    />
                ))}
            </ul>
        )

    return (
        <div className="w-app -ml-20 flex min-h-full flex-col bg-white pb-40">
            <form
                role="search"
                className="px-20 pt-8 pb-12"
                onSubmit={e => e.preventDefault()}>
                <label
                    htmlFor={inputId}
                    className="sr-only">
                    이름 검색
                </label>
                <div className="bg-gray-1 focus-within:outline-primary-main flex items-center gap-8 rounded-full px-16 py-10 focus-within:outline-2">
                    <SearchIcon aria-hidden="true" />
                    <input
                        id={inputId}
                        data-focus-ring="parent"
                        type="search"
                        autoFocus
                        autoComplete="off"
                        enterKeyHint="search"
                        maxLength={MEMBER_SEARCH_MAX}
                        placeholder="이름 2자 이상"
                        aria-describedby={hintId}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        className="text-body1-medium text-gray-7 placeholder:text-gray-4 -my-10 min-w-0 flex-1 bg-transparent py-10 focus:outline-none"
                    />
                </div>
                <p
                    id={hintId}
                    className="sr-only">
                    이름을 2자에서 {MEMBER_SEARCH_MAX}자까지 입력하면 바로
                    검색해요.
                </p>
            </form>
            {/* 결과 수를 화면 낭독기에 알린다 */}
            <p
                role="status"
                className="sr-only">
                {isSearchableQuery(q) && search.data && typed === q
                    ? `${results.length}명을 찾았어요.`
                    : ''}
            </p>
            {body}
        </div>
    )
}

function NoResult({ query }: { query: string }) {
    return (
        <div className="flex flex-col items-center gap-8 px-20 py-60 text-center">
            <p className="text-body1-semibold text-gray-7 break-keep">
                ‘{query}’ 이름의 친구를 찾지 못했어요
            </p>
            <p className="text-body2-medium text-gray-6 break-keep">
                이름을 다시 확인해 보세요. 아직 밥먹댕을 쓰지 않는 친구라면 초대
                링크를 보내 함께 시작할 수 있어요.
            </p>
            <ModalTrigger
                forId={INVITE_SHEET_ID}
                className={`${buttonClass({ color: 'dark' })} mt-8`}>
                친구 초대 링크 보내기
            </ModalTrigger>
            <FriendInviteModal id={INVITE_SHEET_ID} />
        </div>
    )
}

function Hint({ text }: { text: string }) {
    return (
        <EmptyState
            size="inline"
            className="px-20 py-60"
            title={text}
        />
    )
}
