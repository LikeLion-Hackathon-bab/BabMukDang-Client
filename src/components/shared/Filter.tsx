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
    // 선택된 칩은 시안처럼 주황으로 채운다. 흰 글자 대비 4.5:1을 넘기려고 primary-main 대신 primary-700을 쓴다.
    return (
        <button
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="group -my-6 flex shrink-0 cursor-pointer items-center py-6"
            onClick={onClick}>
            <span
                className={`flex min-h-32 flex-row items-center gap-10 rounded-full px-12 py-6 ${selected ? 'bg-primary-700' : 'bg-gray-2'}`}>
                <span
                    className={`text-body2-semibold ${selected ? 'text-white' : 'text-gray-6'}`}>
                    {filter.label}
                </span>
            </span>
        </button>
    )
}
