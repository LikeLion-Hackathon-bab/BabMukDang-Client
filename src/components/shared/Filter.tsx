export function Filter({
    filter,
    onClick,
    activeFilter
}: {
    filter: { key: string; label: string }
    onClick: () => void
    activeFilter: { key: string; label: string }
}) {
    const selected = filter.key === activeFilter.key
    // FilterList(role=tablist) 안의 탭. 보이는 알약 크기는 그대로 두고 누르는 범위만 44px로 넓힌다.
    return (
        <button
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="group -my-6 flex shrink-0 cursor-pointer items-center py-6"
            onClick={onClick}>
            {/* 시안 공통(1881:12892 내 밥약, 1232:25679 동네소식, 2329:10326 쿠폰): 선택 = 주황 채움 + 흰 글자,
                미선택 = 회색 채움. 주황은 토큰 중 흰 글자 대비가 가장 나은 primary-main(3.4:1)을 쓴다. */}
            <span
                className={`flex min-h-32 flex-row items-center gap-10 rounded-full px-12 py-6 ${selected ? 'bg-primary-main' : 'bg-gray-2'}`}>
                <span
                    className={`text-body2-semibold ${selected ? 'text-white' : 'text-gray-6'}`}>
                    {filter.label}
                </span>
            </span>
        </button>
    )
}
