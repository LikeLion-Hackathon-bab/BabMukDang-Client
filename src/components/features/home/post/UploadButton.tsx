import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlbumIcon } from '@/assets/icons'
import { checkPickedFile, checkPickedImageReadable } from '@/apis/upload'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { COLORS } from '@/constants/colors'
import { useArticleStore } from '@/store'

type UploadMethod = 'ALBUM' | 'CAMERA'

// 시안 홈 1060:14145: + 버튼을 누르면 "사진 보관함 / 사진 찍기" 드롭다운이 열린다.
// 사진 찍기는 capture="environment" 로 휴대폰 뒤 카메라를 바로 열고 업로드 유형을 CAMERA 로 보낸다(D33).
// capture 를 모르는 데스크톱 브라우저는 일반 파일 선택 창을 연다.
// 글쓰기 버튼이 둘 이상 떠 있어도 마지막 것이 사라질 때만 토스트 자리를 되돌린다
let mountedButtons = 0

export function UploadButton() {
    const navigate = useNavigate()
    const { setImage, setMethod, setDraft } = useArticleStore()
    const [open, setOpen] = useState(false)
    const [toast, setToast] = useState<string | null>(null)
    const menuId = useId()
    const rootRef = useRef<HTMLDivElement>(null)
    const toggleRef = useRef<HTMLButtonElement>(null)
    const albumInputRef = useRef<HTMLInputElement>(null)
    const cameraInputRef = useRef<HTMLInputElement>(null)
    const firstItemRef = useRef<HTMLButtonElement>(null)
    // 아래로 굴리면 숨기고 위로 굴리면 다시 보인다(DS-27, DM5-11). 늘 떠 있으면 피드 카드 오른쪽을 덮었다.
    // 메뉴가 열렸거나 키보드 초점이 안에 있으면 숨기지 않는다.
    const [hidden, setHidden] = useState(false)
    useEffect(() => {
        const main =
            rootRef.current?.closest('main') ?? document.querySelector('main')
        if (!main) return
        let last = main.scrollTop
        const onScroll = () => {
            const y = main.scrollTop
            if (Math.abs(y - last) < 8) return
            const focused = rootRef.current?.contains(document.activeElement)
            setHidden(y > last && y > 80 && !focused)
            last = y
        }
        main.addEventListener('scroll', onScroll, { passive: true })
        return () => main.removeEventListener('scroll', onScroll)
    }, [])
    const tucked = hidden && !open

    // 이 버튼(bottom-110, 높이 60)이 있는 동안 토스트를 그 위로 올린다.
    // 겹치면 "되돌리기" 같은 토스트 버튼을 이 버튼이 덮어 누를 수 없었다.
    useEffect(() => {
        const root = document.documentElement
        mountedButtons += 1
        root.style.setProperty('--toast-bottom', '182px')
        return () => {
            mountedButtons -= 1
            if (mountedButtons === 0)
                root.style.removeProperty('--toast-bottom')
        }
    }, [])

    useEffect(() => {
        if (!open) return
        firstItemRef.current?.focus()
        const onPointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false)
                toggleRef.current?.focus()
            }
        }
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        return () => {
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('keydown', onKeyDown)
        }
    }, [open])

    const pick = (method: UploadMethod) => {
        setOpen(false)
        const input =
            method === 'CAMERA' ? cameraInputRef.current : albumInputRef.current
        if (!input) return
        // 같은 사진을 다시 골라도 change 가 일어나도록 비운다.
        input.value = ''
        input.click()
    }

    const onFileChange =
        (method: UploadMethod) =>
        async (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0]
            if (!file) return
            // 너무 큰 파일·빈 파일·열 수 없는 사진(HEIC, 이름만 .jpg 인 파일 등)은 고르는 순간 알려 준다. 10MB 상한은 줄인 뒤에 다시 본다.
            try {
                checkPickedFile(file)
                await checkPickedImageReadable(file)
            } catch (err) {
                setToast((err as Error).message)
                return
            }
            // 밥약에서 이어 올리던 초안은 버린다(새 글)
            setDraft(null)
            setMethod(method)
            setImage(file)
            navigate('/upload')
        }

    const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        const items = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="menuitem"]'
            )
        )
        const i = items.indexOf(document.activeElement as HTMLButtonElement)
        const next =
            e.key === 'ArrowDown'
                ? (i + 1) % items.length
                : (i - 1 + items.length) % items.length
        items[next]?.focus()
    }

    return (
        <div
            ref={rootRef}
            onFocusCapture={() => setHidden(false)}
            className={`right-app-20 fixed bottom-110 z-51 flex flex-col items-end gap-8 transition-[translate,opacity] duration-200 motion-reduce:transition-none ${
                tucked
                    ? 'pointer-events-none translate-y-[200px] opacity-0'
                    : ''
            }`}>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label="사진 올리기 방법"
                    onKeyDown={onMenuKeyDown}
                    className="shadow-drop-1 rounded-12 flex w-148 flex-col overflow-hidden bg-white py-4">
                    <button
                        ref={firstItemRef}
                        type="button"
                        role="menuitem"
                        className="text-body2-medium text-gray-7 hover:bg-primary-100 focus-visible:bg-primary-100 flex min-h-44 flex-row items-center gap-8 px-16 text-left outline-none"
                        onClick={() => pick('ALBUM')}>
                        <AlbumIcon
                            aria-hidden
                            className="size-20 shrink-0"
                        />
                        사진 보관함
                    </button>
                    <div
                        aria-hidden
                        className="bg-gray-1 mx-12 h-1"
                    />
                    <button
                        type="button"
                        role="menuitem"
                        className="text-body2-medium text-gray-7 hover:bg-primary-100 focus-visible:bg-primary-100 flex min-h-44 flex-row items-center gap-8 px-16 text-left outline-none"
                        onClick={() => pick('CAMERA')}>
                        <CameraIcon />
                        사진 찍기
                    </button>
                </div>
            )}
            <button
                ref={toggleRef}
                type="button"
                aria-label="음식 사진 올리기"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                className="bg-primary-main shadow-drop-1 focus-visible:outline-primary-700 flex size-60 flex-row items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                onClick={() => setOpen(v => !v)}>
                {/* 시안 1060:14145·1063:21763: 주황 채움 원 + 흰 +. 메뉴가 열리면 45도 돌려 닫기(×)로 보인다. */}
                <svg
                    aria-hidden
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`transition-transform ${open ? 'rotate-45' : ''}`}
                    xmlns="http://www.w3.org/2000/svg">
                    <path
                        d="M12 0.925781V23.2115"
                        stroke={COLORS.white}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M0.857147 12H23.1429"
                        stroke={COLORS.white}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>
            <input
                ref={albumInputRef}
                type="file"
                accept="image/*"
                hidden
                data-testid="upload-album-input"
                onChange={onFileChange('ALBUM')}
            />
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                data-testid="upload-camera-input"
                onChange={onFileChange('CAMERA')}
            />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}

function CameraIcon() {
    return (
        <svg
            aria-hidden
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            className="shrink-0"
            xmlns="http://www.w3.org/2000/svg">
            <path
                d="M2.5 6.75C2.5 6.06 3.06 5.5 3.75 5.5H6L7.25 3.75H12.75L14 5.5H16.25C16.94 5.5 17.5 6.06 17.5 6.75V15C17.5 15.69 16.94 16.25 16.25 16.25H3.75C3.06 16.25 2.5 15.69 2.5 15V6.75Z"
                stroke="#979797"
                strokeWidth="1.5"
                strokeLinejoin="round"
            />
            <circle
                cx="10"
                cy="10.75"
                r="3"
                stroke="#979797"
                strokeWidth="1.5"
            />
        </svg>
    )
}
