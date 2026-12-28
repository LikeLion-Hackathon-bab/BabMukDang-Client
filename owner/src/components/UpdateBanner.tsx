import { useSyncExternalStore } from 'react'
import { ownerUpdate } from '@owner/lib/ownerSw'

// 새 버전이 자리 잡으면 위에 안내를 띄운다. 새로고침은 사장님이 누를 때만(쓰던 글을 잃지 않게).
export function UpdateBanner() {
    const ready = useSyncExternalStore(
        ownerUpdate.subscribe,
        ownerUpdate.isReady,
        () => false
    )
    if (!ready) return null
    return (
        <div
            role="status"
            className="bg-gray-7 text-body2-medium flex items-center justify-between gap-12 px-20 py-10 text-white">
            <span>새 버전이 나왔어요.</span>
            <button
                type="button"
                onClick={() => window.location.reload()}
                className="text-body2-semibold min-h-44 px-8 underline">
                새로고침
            </button>
        </div>
    )
}
