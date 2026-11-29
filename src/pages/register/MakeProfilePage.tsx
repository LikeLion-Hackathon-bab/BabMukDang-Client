import { useEffect, useRef, useState } from 'react'
import { AlbumIcon } from '@/assets/icons'
import { ActionToast, NextButton } from '@/components'
import { useNavigate } from 'react-router-dom'
import { useRegisterStore } from '@/store/registerStore'
import { checkPickedFile, checkPickedImageReadable } from '@/apis/upload'
import { cn } from '@/lib/utils'
import { REGISTER_SCREEN } from './registerScreen'
import { useGetMyProfile } from '@/query/profileQuery'

export function MakeProfilePage() {
    const navigate = useNavigate()
    const draft = useRegisterStore()
    const [name, setName] = useState(draft.userName)
    const [file, setFile] = useState<File | null>(draft.file)
    const [previewUrl, setPreviewUrl] = useState<string | null>(() =>
        draft.file ? URL.createObjectURL(draft.file) : null
    )
    const [toast, setToast] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement | null>(null)
    // 가입 때 카카오에서 받은 사진. 새로 고르지 않으면 이 사진이 그대로 저장된다.
    const { data: me } = useGetMyProfile()
    const savedImageUrl = me?.data?.profileImageUrl || null
    const shownImageUrl = previewUrl ?? savedImageUrl

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl)
        }
    }, [previewUrl])

    const onSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            try {
                checkPickedFile(file)
                await checkPickedImageReadable(file)
            } catch (err) {
                setToast((err as Error).message)
                return
            }
            if (previewUrl) URL.revokeObjectURL(previewUrl)
            const url = URL.createObjectURL(file)
            setPreviewUrl(url)
            setFile(file)
        }
    }

    const onNext = () => {
        const userName = name.trim()
        if (!userName) {
            setToast('프로필 이름을 입력해 주세요.')
            return
        }
        draft.setProfileDraft({ userName, file, previewUrl: null })
        navigate('/prefer-menu')
    }

    return (
        <div
            className={cn(
                REGISTER_SCREEN,
                'flex flex-col justify-between bg-white'
            )}>
            {/* Title */}
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-black">
                    프로필을 만들어주세요!
                </h1>
                <p className="text-caption-medium text-gray-5">
                    앱에서 사용될 프로필 이름을 정해 주세요.
                </p>
            </div>

            {/* Avatar + album overlay */}
            <div className="flex w-full flex-col items-center justify-center gap-54">
                <div className="relative">
                    <div
                        role={shownImageUrl ? 'img' : undefined}
                        aria-label={shownImageUrl ? '프로필 사진' : undefined}
                        className="shadow-drop-1 bg-gray-3 size-176 overflow-hidden rounded-full bg-cover bg-center"
                        style={{
                            backgroundImage: shownImageUrl
                                ? `url("${encodeURI(shownImageUrl)}")`
                                : undefined
                        }}
                    />
                    {/* 프로필 이미지 업로드 버튼 */}
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="앨범에서 사진 선택"
                        className="bg-gray-2 absolute right-0 bottom-0 flex size-41 items-center justify-center rounded-full">
                        <AlbumIcon />
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={onSelectImage}
                        className="hidden"
                    />
                </div>
                {/* 이름 입력 */}
                {/* 초점 테두리가 글자 수를 덮지 않게 간격을 두고, 글자를 키워도 글자 수가 화면 밖으로 나가지 않게(11번 항목 4, 20번 BV4) */}
                <div className="mx-auto flex w-219 max-w-full flex-col gap-6">
                    <div className="flex items-center justify-between gap-8">
                        <input
                            type="text"
                            aria-label="이름 (6자 이내)"
                            value={name}
                            onChange={e => setName(e.target.value.slice(0, 6))}
                            placeholder="이름을 입력해 주세요."
                            className="text-body1-medium text-gray-6 w-full min-w-0 flex-1 bg-transparent focus:outline-none"
                        />
                        <span
                            aria-hidden="true"
                            className="text-body2-medium text-gray-5 shrink-0 text-nowrap">
                            ({name.length}/6자)
                        </span>
                    </div>
                    <div className="border-gray-7 h-0 w-full border-b" />
                </div>
            </div>
            <div></div>
            {/* 다음 버튼 */}
            <NextButton onClick={onNext} />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
