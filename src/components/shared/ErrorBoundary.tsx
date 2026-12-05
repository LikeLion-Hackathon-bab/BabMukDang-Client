import { Component, type ErrorInfo, type ReactNode } from 'react'

import { CardPlateGraphic } from '@/assets/graphics'

interface ErrorBoundaryProps {
    children: ReactNode
}

interface ErrorBoundaryState {
    hasError: boolean
}

/**
 * 렌더 중 예외가 나면 흰 화면 대신 복구 화면을 보여 준다.
 * 최상위(main.tsx)와 라우터 안(App.tsx) 두 곳에 둔다. 최상위에서는 라우터 훅을 쓸 수 없어 location API로 이동한다.
 * 이벤트 핸들러·비동기 오류는 잡지 않는다(React 오류 경계의 범위).
 */
export class ErrorBoundary extends Component<
    ErrorBoundaryProps,
    ErrorBoundaryState
> {
    state: ErrorBoundaryState = { hasError: false }

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('[ErrorBoundary]', error, info.componentStack)
    }

    private handleReload = () => {
        window.location.reload()
    }

    private handleGoHome = () => {
        window.location.replace('/')
    }

    render() {
        if (!this.state.hasError) return this.props.children
        return (
            <main
                role="alert"
                className="bg-gray-1 flex min-h-screen w-full flex-col items-center justify-center gap-24 px-20">
                <CardPlateGraphic
                    aria-hidden="true"
                    className="h-auto w-140 max-w-full"
                />
                <div className="flex flex-col items-center gap-8 text-center">
                    <h1 className="text-title2-semibold text-black">
                        화면을 불러오지 못했어요
                    </h1>
                    <p className="text-body2-medium text-gray-6">
                        일시적인 문제일 수 있어요.
                        <br />
                        새로고침해도 계속되면 홈으로 이동해 주세요.
                    </p>
                </div>
                <div className="flex w-full max-w-353 flex-col gap-10">
                    <button
                        type="button"
                        onClick={this.handleReload}
                        className="rounded-12 bg-primary-700 flex w-full items-center justify-center py-14">
                        <span className="text-title2-semibold text-white">
                            새로고침하기
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={this.handleGoHome}
                        className="rounded-12 bg-gray-2 flex w-full items-center justify-center py-14">
                        <span className="text-title2-semibold text-gray-6">
                            홈으로 가기
                        </span>
                    </button>
                </div>
            </main>
        )
    }
}
