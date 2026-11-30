import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useBottomSheet } from '@/hooks'
import { BOTTOM_NAVIGATION_HEIGHT } from '@/constants/bottomNav'
import {
    BOTTOM_NAV_RESIZE_EVENT,
    readBottomNavHeight
} from '@/components/layout/bottomNavHeight'

interface BottomSheetProps {
    children: React.ReactNode
    snapPoints?: number[]
    initialSnapPoint?: number
    initialExposure?: number
    threshold?: number
    duration?: number
    dragResistance?: number
    enableBackdrop?: boolean
    className?: string
    backdropClassName?: string
    height?: number
}
const HEIGHT = 644

// 시트를 열었을 때 손잡이가 화면 위로 나가지 않게 시트 높이를 화면 높이에 맞춰 줄이고(320×640에서 644px이면 75px 나감),
// 하단 내비 높이는 rem(5.625rem)이라 글자 크기에 맞춰 px로 다시 계산한다.
// useBottomSheet가 처음 값만 쓰므로, 폭이 바뀌거나(회전) 화면이 커지면 시트를 다시 만든다.
// 내비 높이는 BottomNavigation이 알린 실제 값을 먼저 쓴다(글자 200%에서 rem 계산값 180px과 실제 높이가 다르다).
// 키보드로 내비가 잠시 숨으면(변수 없음) 직전 값을 유지해 열린 시트가 다시 만들어지지 않게 한다.
const measure = (prevNav?: number) => {
    const rootFont =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    return {
        width: window.innerWidth,
        viewport: window.innerHeight,
        nav:
            readBottomNavHeight() ??
            prevNav ??
            Math.round((BOTTOM_NAVIGATION_HEIGHT / 16) * rootFont)
    }
}

export function BottomSheet(props: BottomSheetProps) {
    const [size, setSize] = useState(() => measure())
    useEffect(() => {
        const onResize = () =>
            setSize(prev => {
                const next = measure(prev.nav)
                // 키보드로 높이만 줄어든 경우는 무시한다.
                return next.width !== prev.width ||
                    next.viewport > prev.viewport ||
                    next.nav !== prev.nav
                    ? next
                    : prev
            })
        window.addEventListener('resize', onResize)
        window.addEventListener(BOTTOM_NAV_RESIZE_EVENT, onResize)
        return () => {
            window.removeEventListener('resize', onResize)
            window.removeEventListener(BOTTOM_NAV_RESIZE_EVENT, onResize)
        }
    }, [])
    // 열린 시트의 위쪽 = 화면 높이 - 시트 높이 - 처음 노출 높이(useBottomSheet 스냅 계산). 이 값이 0 이상이 되게 한다.
    const height = Math.min(
        props.height ?? HEIGHT,
        size.viewport - (props.initialExposure ?? 30)
    )
    return (
        <BottomSheetInner
            key={`${size.width}x${height}x${size.nav}`}
            {...props}
            height={height}
            navHeight={size.nav}
        />
    )
}

function BottomSheetInner({
    children,
    navHeight = BOTTOM_NAVIGATION_HEIGHT,
    height = HEIGHT,
    snapPoints = [0, height - navHeight],
    initialSnapPoint = 0,
    initialExposure = 30,
    threshold = 200,
    duration = 300,
    dragResistance = 0.2,
    enableBackdrop = true,
    className = '',
    backdropClassName = ''
}: BottomSheetProps & { navHeight?: number }) {
    const {
        isOpen,
        open,
        close,
        translateY,
        containerRef,
        backdropRef,
        handleBackdropClick
    } = useBottomSheet({
        snapPoints,
        initialSnapPoint,
        threshold,
        duration,
        dragResistance,
        enableBackdrop,
        initialExposure
    })
    const contentRef = useRef<HTMLDivElement>(null)
    const handleRef = useRef<HTMLButtonElement>(null)
    // 시트 안에 초점이 있는 채로 닫히면(배경 누름·끌어내림) inert 때문에 초점이 body로 사라진다. 손잡이로 옮긴다.
    // 브라우저가 초점을 정리하기 전(그리기 전)에 옮겨야 해서 layout effect.
    useLayoutEffect(() => {
        if (isOpen) return
        const active = document.activeElement
        if (active && contentRef.current?.contains(active))
            handleRef.current?.focus()
    }, [isOpen])

    return (
        <>
            {/* 배경 오버레이 */}
            {isOpen && (
                <div
                    ref={backdropRef}
                    className={`bg-opacity-50 fixed inset-0 z-40 bg-black transition-opacity duration-300 ${
                        isOpen ? 'opacity-30' : 'opacity-0'
                    } ${backdropClassName}`}
                    onClick={handleBackdropClick}
                />
            )}

            {/* 바텀시트 컨테이너 */}
            <div
                ref={containerRef}
                className={`inset-x-app fixed z-50 origin-top transform rounded-t-3xl bg-white shadow-2xl transition-transform duration-300 ease-out ${className}`}
                style={{
                    transform: `translateY(${translateY}px)`,
                    bottom: `${-height + navHeight + initialExposure}px`,
                    height: `${height}px`
                }}>
                {/* 드래그 핸들 */}
                {/* 끌어서 여닫는 손잡이라 누름 반응(작아짐)을 끈다 */}
                <button
                    ref={handleRef}
                    type="button"
                    data-press="off"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? '공고 패널 닫기' : '공고 패널 열기'}
                    onClick={isOpen ? close : open}
                    className="flex w-full justify-center pt-14 pb-11">
                    <div className="bg-gray-5 h-3 w-76 rounded-full" />
                </button>

                {/* 컨텐츠: 닫혀 있을 때는 내비 뒤에 가려진 입력·버튼에 Tab 초점이 가지 않도록 inert.
                    엿보이는 부분(제목 등)을 누르면 시트를 연다: 탭 처리는 useBottomSheet가 터치·마우스 모두 맡는다
                    (touchstart preventDefault로 click이 생기지 않아 onClick으로는 터치에서 열리지 않았다). */}
                <div className="h-full w-full flex-1 overflow-y-auto">
                    <div
                        ref={contentRef}
                        inert={!isOpen}
                        className="h-full w-full">
                        {children}
                    </div>
                </div>
            </div>
        </>
    )
}
