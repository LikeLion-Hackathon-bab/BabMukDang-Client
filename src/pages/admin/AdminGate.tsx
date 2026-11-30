import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { useAdminMe } from '@/query/adminQuery'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { ADMIN_FORBIDDEN_MESSAGE, isAdminForbidden } from '@/lib/adminCopy'

// 관리자가 아니면(403) 화면 대신 안내를 보인다. 오류로 화면이 깨지지 않게 한다.
export function AdminForbidden() {
    return (
        <div className="flex flex-col items-center gap-12 py-60 text-center">
            <p
                role="alert"
                className="text-body1-semibold text-gray-7">
                {ADMIN_FORBIDDEN_MESSAGE}
            </p>
            <Link
                to="/settings"
                replace
                className="rounded-12 text-body2-semibold text-gray-7 flex min-h-44 items-center bg-white px-16">
                설정으로 가기
            </Link>
        </div>
    )
}

export function AdminGate({ children }: { children: ReactNode }) {
    const { isLoading, error, isSuccess, refetch } = useAdminMe()
    if (isLoading) return <LoadingText text="권한을 확인하는 중…" />
    if (isAdminForbidden(error)) return <AdminForbidden />
    if (!isSuccess)
        return (
            <LoadError
                text="권한을 확인하지 못했어요."
                onRetry={() => refetch()}
            />
        )
    return <>{children}</>
}
