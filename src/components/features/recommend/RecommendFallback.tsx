import { Link } from 'react-router-dom'

import { placesPath, secondaryAction } from './recommendLinks'

// 추천을 못 받았을 때 지어낸 추천 대신 직접 고르는 길을 준다(E2E-10).
export function RecommendFallback({
    message,
    onRetry,
    retrying = false,
    showPlaces = true
}: {
    message: string
    onRetry?: () => void
    retrying?: boolean
    showPlaces?: boolean
}) {
    return (
        <div className="rounded-12 bg-gray-1 flex flex-col gap-12 p-16">
            <div
                role="alert"
                className="flex flex-col gap-4">
                <span className="text-body1-semibold break-words">
                    {message}
                </span>
                <span className="text-caption-medium text-gray-5">
                    다시 받아 보거나, 메뉴를 직접 골라 주변 식당을 찾아보세요.
                </span>
            </div>
            <div className="grid grid-cols-1 gap-8">
                {onRetry && (
                    <button
                        type="button"
                        className={secondaryAction}
                        disabled={retrying}
                        aria-busy={retrying || undefined}
                        onClick={onRetry}>
                        {retrying ? '다시 받는 중…' : '다시 추천받기'}
                    </button>
                )}
                <Link
                    to="/recommend/menus"
                    className={secondaryAction}>
                    메뉴 직접 고르기
                </Link>
                {showPlaces && (
                    <Link
                        to={placesPath()}
                        className={secondaryAction}>
                        주변 식당 찾기
                    </Link>
                )}
            </div>
        </div>
    )
}
