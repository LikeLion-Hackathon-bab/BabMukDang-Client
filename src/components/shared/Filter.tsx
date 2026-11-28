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
            <span
                className={`flex min-h-32 flex-row items-center gap-10 rounded-full px-12 py-6 ${selected ? 'border-primary-main border bg-white' : 'bg-gray-2'}`}>
                <span
                    className={`text-body2-semibold ${selected ? 'text-primary-main' : 'text-gray-4'}`}>
                    {filter.label}
                </span>
            </span>
        </button>
    )
}
