import { handleTabListKeyDown } from './tabKeys'

interface TabHeaderProps {
    tabs: { key: string; label: string }[]
    activeTab: string
    onTabChange: (tab: string) => void
    ariaLabel?: string
    /** 주면 탭에 id·aria-controls 를 붙인다. 패널은 `${idPrefix}-panel`, 탭은 `${idPrefix}-tab-${key}` */
    idPrefix?: string
}

export function TabHeader({
    tabs,
    activeTab,
    onTabChange,
    ariaLabel,
    idPrefix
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
                        id={idPrefix ? `${idPrefix}-tab-${tab.key}` : undefined}
                        aria-controls={
                            idPrefix && selected
                                ? `${idPrefix}-panel`
                                : undefined
                        }
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        className="flex min-h-48 flex-1 cursor-pointer flex-col items-center justify-end"
                        onClick={() => onTabChange(tab.key)}>
                        {/* 시안(1356:6026)처럼 탭 글자는 화면 제목보다 한 단계 작게. 작은 글자라 선택은 primary-700(DS-26, DV1-6) */}
                        <span
                            className={`text-body1-semibold ${
                                selected ? 'text-primary-700' : 'text-gray-5'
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
