import { DeleteCircleIcon, SearchIcon } from '@/assets/icons'
import { useRef, useState } from 'react'
import { isSubmitEnter } from '@/lib/imeEnter'

export function SearchInput({
    handleSearch,
    className,
    placeholder
}: {
    handleSearch: (searchKeyword: string) => void
    className?: string
    placeholder?: string
}) {
    const [searchKeyword, setSearchKeyword] = useState<string>('')
    const inputRef = useRef<HTMLInputElement>(null)
    // 검색어 초기화: 입력만 비우면 걸러진 목록이 그대로 남았다(검증 15). 빈 검색어로 다시 검색해
    // 전체 목록으로 되돌리고(호출하는 화면들은 빈 검색어를 '초기 목록'으로 처리한다),
    // 사라지는 지우기 버튼 대신 입력란으로 초점을 옮긴다.
    const clearSearch = () => {
        setSearchKeyword('')
        handleSearch('')
        inputRef.current?.focus()
    }

    // Enter 로 검색. 한글 조합 확정 Enter 는 넘겨서 같은 검색어로 두 번 요청하지 않는다(AX-11)
    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (isSubmitEnter(e)) {
            e.preventDefault()
            handleSearch(searchKeyword)
        }
    }
    return (
        <div
            className={`shadow-drop-1 z-10 flex w-full items-center justify-between rounded-full bg-white px-16 py-8 ${className}`}>
            <input
                ref={inputRef}
                // 모바일 키보드에 '검색' 키를 띄운다(AX-10). 브라우저 자체 지우기(x)는 아래 버튼과 겹쳐 숨긴다
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                placeholder={placeholder}
                aria-label={placeholder ?? '검색어'}
                className="text-body1-medium text-gray-7 placeholder:text-gray-3 -my-10 min-w-0 flex-1 appearance-none bg-transparent py-10 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                value={searchKeyword}
                onChange={e => setSearchKeyword(e.target.value)}
                onKeyDown={handleKeyPress}
            />
            <div className="flex shrink-0 items-center gap-10">
                {searchKeyword && (
                    <button
                        onClick={clearSearch}
                        type="button"
                        aria-label="입력 지우기"
                        className="relative -my-14 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-5 before:-left-15 before:content-['']">
                        <DeleteCircleIcon />
                    </button>
                )}
                <button
                    type="button"
                    aria-label="검색"
                    className="relative -my-12 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-16 before:-left-5 before:content-['']"
                    onClick={() => handleSearch(searchKeyword)}>
                    <SearchIcon />
                </button>
            </div>
        </div>
    )
}
