import { APP_COMMIT, APP_VERSION } from '@/lib/appVersion'
import { useSubScreen } from './useSubScreen'

export function VersionPage({
    version = APP_VERSION,
    commit = APP_COMMIT
}: {
    version?: string
    commit?: string
}) {
    useSubScreen('버전 정보')
    return (
        <div className="flex flex-col items-center gap-16 pt-40 pb-40">
            <img
                src="/app_logo.svg"
                alt=""
                width={72}
                height={72}
            />
            <p className="text-title2-semibold text-black">밥먹댕</p>
            <dl className="rounded-12 flex w-full flex-col bg-white px-16">
                <div
                    className={`border-gray-2 flex min-h-52 items-center justify-between gap-12 ${commit ? 'border-b' : ''}`}>
                    <dt className="text-body2-medium text-gray-6">앱 버전</dt>
                    <dd className="text-body1-medium text-black">
                        {version || '알 수 없음'}
                    </dd>
                </div>
                {commit && (
                    <div className="flex min-h-52 items-center justify-between gap-12">
                        <dt className="text-body2-medium text-gray-6">빌드</dt>
                        <dd className="text-body1-medium font-mono text-black">
                            {commit}
                        </dd>
                    </div>
                )}
            </dl>
            <p className="text-caption-regular text-gray-5 text-center break-keep">
                문의할 때 이 버전이 함께 보내져요.
            </p>
        </div>
    )
}
