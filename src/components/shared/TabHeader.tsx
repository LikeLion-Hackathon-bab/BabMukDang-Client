import { handleTabListKeyDown } from './tabKeys'

interface TabHeaderProps {
    tabs: { key: string; label: string }[]
    activeTab: string
    onTabChange: (tab: string) => void
    ariaLabel?: string
}

export function TabHeader({
    tabs,
    activeTab,
    onTabChange,
    ariaLabel
}: TabHeaderProps) {
    const activeIndex = Math.max(
        0,
        tabs.findIndex(tab => tab.key === activeTab)
    )
    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            onKeyDown={e =>
                handleTabListKeyDown(e, tabs.length, activeIndex, i =>
                    onTabChange(tabs[i].key)
                )
            }
            className="flex w-full flex-row justify-center bg-white pt-4">
            {tabs.map(tab => {
                const selected = activeTab === tab.key
                return (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className="flex min-h-44 flex-1 cursor-pointer flex-col items-center justify-end"
                        onClick={() => onTabChange(tab.key)}>
                        <span
                            className={`text-title2-bold ${
                                selected ? 'text-primary-main' : 'text-gray-3'
                            }`}>
                            {tab.label}
                        </span>
                        <div
                            aria-hidden="true"
                            className={`mt-6 h-2 w-full rounded-full ${
                                selected ? 'bg-primary-main' : 'bg-white'
                            }`}></div>
                    </button>
                )
            })}
        </div>
    )
}
