import { cn } from '@/lib'
import { Filter } from './Filter'
import { handleTabListKeyDown } from './tabKeys'

export function FilterList({
    filterList,
    activeFilter,
    setActiveFilter,
    className,
    ariaLabel = '필터'
}: {
    filterList: { key: string; label: string }[]
    activeFilter: { key: string; label: string }
    setActiveFilter: (f: { key: string; label: string }) => void
    className?: string
    ariaLabel?: string
}) {
    const activeIndex = Math.max(
        0,
        filterList.findIndex(f => f.key === activeFilter.key)
    )
    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            onKeyDown={e =>
                handleTabListKeyDown(e, filterList.length, activeIndex, i =>
                    setActiveFilter(filterList[i])
                )
            }
            className={cn('flex gap-10', className)}>
            {filterList.map(filter => (
                <Filter
                    key={filter.key}
                    filter={filter}
                    activeFilter={activeFilter}
                    onClick={() => setActiveFilter(filter)}
                />
            ))}
        </div>
    )
}
