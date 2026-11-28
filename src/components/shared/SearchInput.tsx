import { DeleteCircleIcon, SearchIcon } from '@/assets/icons'
import { useState } from 'react'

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
    // 검색어 초기화 함수
    const clearSearch = () => {
        setSearchKeyword('')
    }

    // Enter 키로 메시지 전송
    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSearch(searchKeyword)
        }
    }
    return (
        <div
            className={`shadow-drop-1 z-10 flex w-full items-center justify-between rounded-full bg-white px-16 py-8 ${className}`}>
            <input
                type="text"
                placeholder={placeholder}
                aria-label={placeholder ?? '검색어'}
                className="text-body1-medium text-gray-7 placeholder:text-gray-3 min-w-0 flex-1 bg-transparent focus:outline-none"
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
                        className="-my-14 flex h-44 w-24 items-center justify-center">
                        <DeleteCircleIcon />
                    </button>
                )}
                <button
                    type="button"
                    aria-label="검색"
                    className="-my-12 flex h-44 w-24 items-center justify-center"
                    onClick={() => handleSearch(searchKeyword)}>
                    <SearchIcon />
                </button>
            </div>
        </div>
    )
}
