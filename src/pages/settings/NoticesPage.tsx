import { useState } from 'react'

import { NOTICES, type Notice } from '@/constants/notices'
import { useSubScreen } from './useSubScreen'

function formatDate(iso: string) {
    const [y, m, d] = iso.split('-').map(Number)
    return `${y}년 ${m}월 ${d}일`
}

function NoticeItem({ notice }: { notice: Notice }) {
    const [open, setOpen] = useState(false)
    const bodyId = `notice-${notice.id}`
    return (
        <li className="border-gray-2 border-b last:border-b-0">
            <h2>
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() => setOpen(v => !v)}
                    className="flex min-h-52 w-full items-center justify-between gap-12 px-16 py-12 text-left">
                    <span className="flex min-w-0 flex-col gap-4">
                        <span className="text-body1-medium break-keep text-black">
                            {notice.title}
                        </span>
                        <span className="text-caption-regular text-gray-5">
                            <time dateTime={notice.date}>
                                {formatDate(notice.date)}
                            </time>
                        </span>
                    </span>
                    <svg
                        aria-hidden="true"
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        className={`text-gray-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}>
                        <path
                            d="M3 6l5 5 5-5"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </button>
            </h2>
            <div
                id={bodyId}
                hidden={!open}
                className="text-body2-medium text-gray-7 px-16 pb-16 break-words whitespace-pre-line">
                {notice.body}
            </div>
        </li>
    )
}

export function NoticesPage({ notices = NOTICES }: { notices?: Notice[] }) {
    useSubScreen('공지사항')
    if (notices.length === 0)
        return (
            <p
                role="status"
                className="text-body2-medium text-gray-5 py-40 text-center">
                아직 공지사항이 없어요
            </p>
        )
    return (
        <ul className="rounded-12 mt-12 mb-24 overflow-hidden bg-white">
            {notices.map(n => (
                <NoticeItem
                    key={n.id}
                    notice={n}
                />
            ))}
        </ul>
    )
}
