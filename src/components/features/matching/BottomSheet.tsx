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
    // 화면 크기가 바뀌어 시트를 다시 만들 때 열려 있던 시트는 열린 채로 다시 만든다.
    // 예전에는 늘 닫힌 채로 다시 만들어서, 휴대폰 키보드가 닫히며 화면이 커지면(예: 공고 수정하기가
    // 첫 입력란에 초점을 옮긴 뒤) 열린 시트가 저절로 내려갔다.
    const openRef = useRef<boolean | null>(null)
    // 열린 시트의 위쪽 = 화면 높이 - 시트 높이 - 처음 노출 높이(useBottomSheet 스냅 계산). 이 값이 0 이상이 되게 한다.
    const height = Math.min(
        props.height ?? HEIGHT,
        size.viewport - (props.initialExposure ?? 30)
    )
    return (
        <BottomSheetInner
            key={`${size.width}x${height}x${size.nav}`}
            {...props}
            initialSnapPoint={
                openRef.current === null
                    ? props.initialSnapPoint
                    : openRef.current
                      ? 1
                      : 0
            }
            onOpenChange={open => {
                openRef.current = open
            }}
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
    backdropClassName = '',
    onOpenChange
}: BottomSheetProps & {
    navHeight?: number
    onOpenChange?: (open: boolean) => void
}) {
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
    useEffect(() => {
        onOpenChange?.(isOpen)
    }, [isOpen, onOpenChange])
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
                    className={`bg-opacity-50 fixed inset-0 z-510 bg-black transition-opacity duration-300 ${
                        isOpen ? 'opacity-30' : 'opacity-0'
                    } ${backdropClassName}`}
                    onClick={handleBackdropClick}
                />
            )}

            {/* 바텀시트 컨테이너 */}
            <div
                ref={containerRef}
                // 열리면 탭바(z-500) 위로 올라와 화면 전체를 덮는 모달이 된다(DS-17). 엿보기 상태는 탭바 아래.
                className={`inset-x-app fixed ${isOpen ? 'z-520' : 'z-50'} flex origin-top transform flex-col rounded-t-3xl bg-white shadow-2xl transition-transform duration-300 ease-out ${className}`}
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
                    className="flex w-full shrink-0 justify-center pt-14 pb-11">
                    <div className="bg-gray-5 h-3 w-76 rounded-full" />
                </button>

                {/* 컨텐츠: 닫혀 있을 때는 내비 뒤에 가려진 입력·버튼에 Tab 초점이 가지 않도록 inert.
                    엿보이는 부분(제목 등)을 누르면 시트를 연다: 탭 처리는 useBottomSheet가 터치·마우스 모두 맡는다
                    (touchstart preventDefault로 click이 생기지 않아 onClick으로는 터치에서 열리지 않았다). */}
                {/* 스크롤 영역은 손잡이 아래부터 하단 내비 위까지다. 열린 시트의 아래 navHeight만큼은 내비가 덮으므로
                    예전처럼 시트 높이 전체(h-full)를 쓰면 마지막 줄(승인 후 참여·올리기 버튼)이 내비 뒤로 숨어
                    끝까지 내려도 보이지 않았다. 시트 높이가 화면에 따라 줄어도 이 영역 안에서 끝까지 스크롤된다. */}
                {/* 닫힌 시트는 스크롤하지 않는다(C-AX2). 스크롤 영역이면 Chrome 이 Tab 초점을 주는데,
                    안은 inert 라 내비 뒤에 숨은 빈 영역에 초점이 머물고 화면낭독기는 시트 전체 글을 읽었다. */}
                <div
                    data-sheet-scroll
                    className={`min-h-0 w-full flex-1 overscroll-contain ${isOpen ? 'overflow-y-auto' : 'overflow-hidden'}`}
                    style={{
                        // 열린 시트는 탭바를 덮으므로 그 자리까지 내용이 내려온다(아이폰 홈 막대 자리만 비움)
                        marginBottom: isOpen
                            ? 'env(safe-area-inset-bottom)'
                            : `${navHeight}px`
                    }}>
                    <div
                        ref={contentRef}
                        inert={!isOpen}
                        // 내용이 짧아도 아이 요소(배경색)가 내비 위까지 차도록 세로 flex로 둔다(아이가 flex-1)
                        className="flex min-h-full w-full flex-col">
                        {children}
                    </div>
                </div>
            </div>
        </>
    )
}
