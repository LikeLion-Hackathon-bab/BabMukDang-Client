import { useEffect, useId, useState } from 'react'

import { useHeader } from '@/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { MEMBER_SEARCH_MAX } from '@/apis/friends'
import { isSearchableQuery, useMemberSearch } from '@/query/friendsQuery'
import { MemberRow } from '@/components/features/friend'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { SearchIcon } from '@/assets/icons'
import { searchErrorMessage } from '@/lib/friendRequestCopy'

// 입력이 멈춘 뒤 이만큼 지나야 검색한다
export const SEARCH_DEBOUNCE_MS = 300

// 친구 찾기(/members/search): 닉네임 2~20자 → 300ms 뒤 검색. 키에 검색어가 있어 지금 검색어의 결과만 보인다.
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
    if (typed.length === 0) body = <Hint text="닉네임으로 친구를 찾아보세요." />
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
    else if (results.length === 0) body = <Hint text="검색 결과가 없어요." />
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
                    닉네임 검색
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
                        placeholder="닉네임 2자 이상"
                        aria-describedby={hintId}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        className="text-body1-medium text-gray-7 placeholder:text-gray-4 min-w-0 flex-1 bg-transparent focus:outline-none"
                    />
                </div>
                <p
                    id={hintId}
                    className="sr-only">
                    닉네임을 2자에서 {MEMBER_SEARCH_MAX}자까지 입력하면 바로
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

function Hint({ text }: { text: string }) {
    return (
        <p className="text-body2-medium text-gray-5 px-20 py-60 text-center break-keep">
            {text}
        </p>
    )
}
