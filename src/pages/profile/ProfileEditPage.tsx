import { LoadingText } from '@/components/shared/LoadState'
import { ModifyIcon } from '@/assets/icons'
import { ActionToast, GoodBadChip, ProfileAvatar } from '@/components'
import {
    checkPickedFile,
    checkPickedImageReadable,
    isUploadFileError
} from '@/apis/upload'
import { useHeader } from '@/hooks'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useGetMyProfileDetail, useSaveMyProfile } from '@/query/profileQuery'
import { PreferenceItem, allergyLabels } from '@/apis/profile'
import { knownLabelMap, labelsToCodes } from '@/apis/foodCodes'
import { unsavableFoodMessage } from '@/lib/profileFoodCheck'
import {
    CUSTOM_ALLERGY_LIMIT_MESSAGE,
    CUSTOM_ALLERGY_MAX,
    preferenceSaveErrorMessage
} from '@/lib/customAllergy'
import { useAllergyConsent } from '@/components/features/terms'

type ChipVariant = 'good' | 'bad'

// 칩 입력: Enter 또는 쉼표로 항목을 추가하고, 칩을 누르거나 빈 입력에서 Backspace로 지운다.
// 라벨에 띄어쓰기가 있는 항목("강한 향신료")이 있어 띄어쓰기로는 나누지 않는다.
function TagInput({
    id,
    value,
    onChange,
    variant
}: {
    id: string
    value: string[]
    onChange: (val: string[]) => void
    variant: ChipVariant
}) {
    const [text, setText] = useState('')
    const commit = (raw: string) => {
        const label = raw.trim()
        if (label && !value.includes(label)) onChange([...value, label])
        setText('')
    }

    return (
        <div
            className="rounded-12 border-gray-2 flex min-h-80 flex-col gap-10 border bg-white p-12"
            onClick={() => {
                const input = document.getElementById(id)
                if (input) (input as HTMLInputElement).focus()
            }}>
            <div className="flex flex-wrap items-center gap-10">
                {value.map(item => (
                    <button
                        type="button"
                        key={item}
                        aria-label={`${item} 지우기`}
                        onClick={e => {
                            e.stopPropagation()
                            onChange(value.filter(v => v !== item))
                        }}>
                        <GoodBadChip
                            text={item}
                            isGood={variant === 'good'}
                        />
                    </button>
                ))}
            </div>
            <input
                id={id}
                type="text"
                value={text}
                maxLength={20}
                onChange={e => {
                    const next = e.target.value
                    if (next.endsWith(',')) commit(next.slice(0, -1))
                    else setText(next)
                }}
                onBlur={() => commit(text)}
                onKeyDown={e => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        commit(text)
                    } else if (
                        e.key === 'Backspace' &&
                        text === '' &&
                        value.length > 0
                    ) {
                        onChange(value.slice(0, -1))
                        e.preventDefault()
                    }
                }}
                className="text-body1-medium min-w-60 flex-1 border-none bg-transparent p-0 outline-none"
                placeholder="입력 후 Enter로 추가"
            />
        </div>
    )
}

const labels = (items?: PreferenceItem[]) =>
    (items ?? []).map(item => item.label)

export function ProfileEditPage() {
    const navigate = useNavigate()
    const { data: detail, isError, refetch } = useGetMyProfileDetail()
    const [loaded, setLoaded] = useState(false)
    const [name, setName] = useState('')
    const [bio, setBio] = useState('')
    const [favoriteFoods, setFavoriteFoods] = useState<string[]>([])
    const [dislikedFoods, setDislikedFoods] = useState<string[]>([])
    const [allergies, setAllergies] = useState<string[]>([])
    const allergyConsent = useAllergyConsent()
    const [file, setFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [toast, setToast] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement | null>(null)
    const { setTitle, resetHeader, setRightElement } = useHeader()
    const { mutate: save, isPending } = useSaveMyProfile(
        () => navigate('/profile'),
        e =>
            setToast(
                isUploadFileError(e)
                    ? e.message
                    : preferenceSaveErrorMessage(
                          e,
                          '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
                      )
            )
    )

    // 기존 값으로 한 번 채운다.
    useEffect(() => {
        if (!detail || loaded) return
        const me = detail.data
        setName(me.userName ?? '')
        setBio(me.bio ?? '')
        setFavoriteFoods(labels(me.likes))
        setDislikedFoods(labels(me.dislikes))
        // 직접 입력 알레르기도 함께 채워야 저장할 때 지워지지 않는다(F07)
        setAllergies(allergyLabels(me))
        setLoaded(true)
    }, [detail, loaded])

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl)
        }
    }, [previewUrl])

    const handleSave = async () => {
        if (!detail || isPending) return
        const userName = name.trim()
        if (!userName) {
            setToast('이름을 입력해 주세요.')
            return
        }
        const me = detail.data
        const known = knownLabelMap([
            ...me.likes,
            ...me.dislikes,
            ...me.allergies
        ])
        // 저장되지 않는 입력은 조용히 빼지 않고 알려서 고치게 한다(G1-04).
        const unsavable = unsavableFoodMessage(
            favoriteFoods,
            dislikedFoods,
            known
        )
        if (unsavable) {
            setToast(unsavable)
            return
        }
        const liked = labelsToCodes(favoriteFoods, known)
        const disliked = labelsToCodes(dislikedFoods, known)
        const allergy = labelsToCodes(allergies, known)
        // 서버가 직접 입력 알레르기를 10개까지만 받는다. 넘으면 이름만 바뀌고 취향은 실패한다.
        if (allergy.custom.length > CUSTOM_ALLERGY_MAX) {
            setToast(CUSTOM_ALLERGY_LIMIT_MESSAGE)
            return
        }
        // 알레르기 동의 없이 알레르기가 남아 있으면(약관 기능 전에 저장한 회원) 서버가 400으로 막는다.
        // 저장 전에 동의를 받거나, 알레르기를 지우게 한다.
        if (
            allergy.codes.length + allergy.custom.length > 0 &&
            !(await allergyConsent.ensure())
        ) {
            setToast(
                allergyConsent.declineMessage(
                    '알레르기를 지우거나 알레르기 정보 수집·이용에 동의해 주세요.'
                )
            )
            return
        }
        // 알레르기 칸에 넣은 선택지가 비선호 분류라도 사용자가 넣은 칸을 따른다.
        save({
            userName,
            bio: bio.trim(),
            profileImageUrl: me.profileImageUrl ?? null,
            file,
            saved: {
                likes: me.likes.map(item => item.code),
                dislikes: me.dislikes.map(item => item.code),
                allergies: me.allergies.map(item => item.code)
            },
            preferences: {
                likedCodes: liked.codes,
                dislikedCodes: disliked.codes.filter(
                    code => !liked.codes.includes(code)
                ),
                allergyCodes: allergy.codes,
                customLikedLabels: liked.custom,
                customDislikedLabels: disliked.custom,
                customAllergyLabels: allergy.custom
            }
        })
    }
    // 헤더 버튼은 한 번만 등록하므로 최신 상태를 ref로 읽는다.
    const saveRef = useRef(handleSave)
    saveRef.current = handleSave

    useEffect(() => {
        setTitle('내 정보 수정')
        setRightElement(
            <button
                type="button"
                className="text-body1-semibold text-gray-8"
                onClick={() => saveRef.current()}>
                저장
            </button>
        )
        return () => {
            resetHeader()
        }
    }, [])

    const imageUrl = previewUrl ?? detail?.data.profileImageUrl ?? undefined

    if (isError)
        return (
            <button
                type="button"
                className="text-body2-medium text-gray-6 pt-20"
                onClick={() => refetch()}>
                내 정보를 불러오지 못했어요. 다시 불러오기
            </button>
        )
    // 받기 전에 빈 칸을 보여 주면 입력한 글자가 도착한 값에 덮인다(CE-23).
    if (!loaded) return <LoadingText text="내 정보를 불러오는 중…" />

    return (
        // 시안 2249:10863: 흰 바탕. Layout main 의 좌우 여백(20px)까지 칠하도록 그만큼 넓혀 다시 안쪽 여백을 준다
        // 아래 여백(하단 내비 높이)도 같이 칠해 키보드로 내비가 숨거나 끝까지 스크롤해도 회색 띠가 안 보인다.
        // 전역 배경은 다른 화면이 쓰므로 그대로 둔다.
        <div className="-mx-20 -mb-[var(--bottom-nav-height,5.625rem)] min-h-[calc(100%+var(--bottom-nav-height,5.625rem))] bg-white px-20 pb-[var(--bottom-nav-height,5.625rem)]">
            <div className="flex w-full max-w-346 flex-col gap-30 pt-20">
                {/* 프로필 이미지 + 수정 아이콘 */}
                <div className="flex items-end justify-center">
                    <div className="relative size-86">
                        <ProfileAvatar
                            src={imageUrl}
                            label="내 프로필 사진"
                            className="size-86 shadow-[-2px_-2px_10px_rgba(153,153,153,0.1),_2px_2px_10px_rgba(153,153,153,0.1)]"
                        />
                        <button
                            type="button"
                            className="rounded-15 bg-gray-2 absolute top-66 left-66 flex size-20 items-center justify-center before:absolute before:-inset-12 before:content-['']"
                            aria-label="프로필 사진 수정"
                            onClick={() => fileInputRef.current?.click()}>
                            <div className="relative size-10">
                                <ModifyIcon className="size-10" />
                            </div>
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async e => {
                                const next = e.target.files?.[0]
                                if (!next) return
                                try {
                                    checkPickedFile(next)
                                    await checkPickedImageReadable(next)
                                } catch (err) {
                                    setToast((err as Error).message)
                                    return
                                }
                                setFile(next)
                                setPreviewUrl(URL.createObjectURL(next))
                            }}
                        />
                    </div>
                </div>

                {/* 입력 영역 */}
                <div className="flex flex-col gap-20">
                    {/* 이름 */}
                    <div className="flex items-center gap-30">
                        <label
                            htmlFor="profileNameInput"
                            className="text-body1-semibold text-nowrap text-black">
                            이름
                        </label>
                        <div className="rounded-12 border-gray-2 flex w-full min-w-0 items-center gap-10 border bg-white p-12">
                            <input
                                id="profileNameInput"
                                type="text"
                                value={name}
                                maxLength={6}
                                onChange={e =>
                                    setName(e.target.value.slice(0, 6))
                                }
                                placeholder="이름을 입력해 주세요."
                                className="text-body1-medium min-w-0 flex-1 border-none bg-transparent outline-none"
                            />
                        </div>
                    </div>

                    {/* 소개글 */}
                    <div className="flex items-center gap-16">
                        <label
                            htmlFor="profileBioInput"
                            className="text-body1-semibold text-nowrap text-black">
                            소개글
                        </label>
                        <div className="rounded-12 border-gray-2 flex w-full min-w-0 items-center gap-10 border bg-white p-12">
                            <input
                                id="profileBioInput"
                                type="text"
                                value={bio}
                                maxLength={150}
                                onChange={e => setBio(e.target.value)}
                                placeholder="나를 한 줄로 소개해 주세요."
                                className="text-body1-medium min-w-0 flex-1 border-none bg-transparent outline-none"
                            />
                        </div>
                    </div>

                    {/* 좋아하는 음식 */}
                    <div className="flex flex-col gap-12">
                        <label
                            htmlFor="favoriteFoodsInput"
                            className="text-body1-semibold text-black">
                            좋아하는 음식
                        </label>
                        <TagInput
                            id="favoriteFoodsInput"
                            value={favoriteFoods}
                            onChange={setFavoriteFoods}
                            variant="good"
                        />
                    </div>

                    {/* 못 먹는 음식 */}
                    <div className="flex flex-col gap-12">
                        <label
                            htmlFor="dislikedFoodsInput"
                            className="text-body1-semibold text-black">
                            못 먹는 음식
                        </label>
                        <TagInput
                            id="dislikedFoodsInput"
                            value={dislikedFoods}
                            onChange={setDislikedFoods}
                            variant="bad"
                        />
                    </div>

                    {/* 알레르기 */}
                    <div className="flex flex-col gap-12">
                        <label
                            htmlFor="allergiesInput"
                            className="text-body1-semibold text-black">
                            알레르기
                        </label>
                        <TagInput
                            id="allergiesInput"
                            value={allergies}
                            onChange={async next => {
                                // 알레르기를 더할 때만 별도 동의를 확인한다(지우기는 언제나 된다).
                                if (
                                    next.length > allergies.length &&
                                    !(await allergyConsent.ensure())
                                ) {
                                    setToast(
                                        allergyConsent.declineMessage(
                                            '동의하지 않으면 알레르기는 저장하지 않아요.'
                                        )
                                    )
                                    return
                                }
                                setAllergies(next)
                            }}
                            variant="bad"
                        />
                    </div>
                </div>
                <ActionToast
                    message={toast}
                    onClose={() => setToast(null)}
                />
                {allergyConsent.sheet}
            </div>
        </div>
    )
}
