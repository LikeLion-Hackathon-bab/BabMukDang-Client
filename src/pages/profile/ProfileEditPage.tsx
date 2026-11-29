import { LoadingText } from '@/components/shared/LoadState'
import { ModifyIcon } from '@/assets/icons'
import {
    ActionToast,
    CustomFoodInput,
    FoodChoiceChips,
    ProfileAvatar
} from '@/components'
import {
    checkPickedFile,
    checkPickedImageReadable,
    isUploadFileError
} from '@/apis/upload'
import { useHeader } from '@/hooks'
import { useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    PartialSaveError,
    useGetMyProfileDetail,
    useSaveMyProfile
} from '@/query/profileQuery'
import {
    PreferenceItem,
    STALE_PROFILE_MESSAGE,
    allergyLabels,
    dislikeLabels,
    isStaleProfileError,
    likeLabels,
    supportsCustomFoods
} from '@/apis/profile'
import {
    ALLERGY_OPTIONS,
    PREFER_OPTIONS,
    knownLabelMap,
    labelsToCodes
} from '@/apis/foodCodes'
import { allergyGroupNotice, allergyGroupOf, josa } from '@/lib/allergyGroup'
import { unsavableFoodMessage } from '@/lib/profileFoodCheck'
import {
    CUSTOM_ALLERGY_LIMIT_MESSAGE,
    CUSTOM_ALLERGY_MAX,
    CUSTOM_FOOD_LIMIT_MESSAGE,
    CUSTOM_FOOD_MAX,
    preferenceSaveErrorMessage
} from '@/lib/customAllergy'
import { useAllergyConsent } from '@/components/features/terms'

// 온보딩과 같은 선택지. 알레르기 화면의 12개를 저장되는 칸(알레르기·못 먹는 음식)에 맞게 나눈다.
const DISLIKE_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'dislike')
const ALLERGY_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'allergy')

// 선택지에 없는 값(예전 직접 입력, 다른 칸 선택지)
const notIn = (values: string[], options: { label: string }[]) =>
    values.filter(v => !options.some(o => o.label === v))

const toggleIn = (set: Dispatch<SetStateAction<string[]>>) => (label: string) =>
    set(prev =>
        prev.includes(label) ? prev.filter(v => v !== label) : [...prev, label]
    )

export function ProfileEditPage() {
    const navigate = useNavigate()
    const {
        data: detail,
        isError,
        isFetching,
        refetch
    } = useGetMyProfileDetail()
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
    // 칸을 채운 그 순간의 서버 값. 저장 때 버전·사진·라벨 대조는 이것만 쓴다.
    // 수정 중에 프로필이 다시 받아져도(재연결 등) 버전만 새것이 되어 다른 기기 저장을 덮는 일이 없게 한다.
    const base = useRef<{
        version?: number
        preferenceRevision?: number
        profileImageUrl: string | null
        items: PreferenceItem[]
        userName: string
        bio: string
    } | null>(null)

    const customAllergies = notIn(allergies, ALLERGY_CHOICES)
    // 옛 서버는 직접 입력한 좋아하는/못 먹는 음식을 저장하지 않으므로 그때는 입력 칸을 숨긴다.
    const canTypeFoods = detail ? supportsCustomFoods(detail.data) : false

    // 직접 입력한 좋아하는/못 먹는 음식. 선택지 이름이면 그 칩을 선택하고, 아니면 글자로 넣는다.
    const addCustomFood = (kind: 'like' | 'dislike', raw: string) => {
        const label = raw.trim()
        if (!label) return
        // 추천은 메뉴 이름에서 두 글자 이상만 찾는다(한 글자 '파'는 파스타까지 걸림).
        if (label.length < 2) {
            setToast('음식 이름을 두 글자 이상 써 주세요.')
            return
        }
        const [mine, other, setMine, options, otherName] =
            kind === 'like'
                ? ([
                      favoriteFoods,
                      dislikedFoods,
                      setFavoriteFoods,
                      PREFER_OPTIONS,
                      '못 먹는 음식'
                  ] as const)
                : ([
                      dislikedFoods,
                      favoriteFoods,
                      setDislikedFoods,
                      DISLIKE_CHOICES,
                      '좋아하는 음식'
                  ] as const)
        const option = allergyGroupOf(label, options)
        const name = option && options.includes(option) ? option.label : label
        if (mine.includes(name)) return
        // 서버는 같은 음식이 두 칸에 함께 있으면 저장을 막는다.
        if (other.includes(name)) {
            setToast(
                `${name}${josa(name, '은', '는')} ${otherName}에 있어요. 거기서 먼저 지워 주세요.`
            )
            return
        }
        if (name === label && notIn(mine, options).length >= CUSTOM_FOOD_MAX) {
            setToast(CUSTOM_FOOD_LIMIT_MESSAGE)
            return
        }
        setMine(prev => [...prev, name])
    }

    // 직접 입력 알레르기. 서버 한도(10개)는 코드가 없는 글자만 센다(handleSave의 labelsToCodes와 같은 기준).
    // 알레르기는 건강 정보라 더할 때만 별도 동의를 확인한다(지우기는 언제나 된다).
    const consentToAddAllergy = async () => {
        if (await allergyConsent.ensure()) return true
        setToast(
            allergyConsent.declineMessage(
                '동의하지 않으면 알레르기는 저장하지 않아요.'
            )
        )
        return false
    }
    const toggleAllergy = async (label: string) => {
        if (!allergies.includes(label) && !(await consentToAddAllergy())) return
        toggleIn(setAllergies)(label)
    }

    const addCustomAllergy = async (raw: string) => {
        const label = raw.trim()
        if (!label) return
        // 다른 칸 선택지 이름이면 그 칸에서 고르게 한다(띄어쓰기는 무시).
        const dislike = allergyGroupOf(label, DISLIKE_CHOICES)
        if (dislike && DISLIKE_CHOICES.includes(dislike)) {
            const name = dislike.label
            setDislikedFoods(prev =>
                prev.includes(name) ? prev : [...prev, name]
            )
            setToast(
                `${name}${josa(name, '은', '는')} 못 먹는 음식에서 선택했어요.`
            )
            return
        }
        if (allergyGroupOf(label, PREFER_OPTIONS)) {
            setToast('알레르기에는 재료 이름을 써 주세요.')
            return
        }
        // 묶음 재료(새우 → 갑각류)면 묶음 칩도 고른다. 추천이 재료표로 거르게 하려는 것.
        const group = allergyGroupOf(label, ALLERGY_CHOICES)
        if (!(await consentToAddAllergy())) return
        const isCode = (v: string) =>
            knownLabelMap(detail ? detail.data.allergies : []).has(v)
        const typed = group && group.label === label ? [] : [label]
        const next = Array.from(
            new Set([...allergies, ...(group ? [group.label] : []), ...typed])
        )
        if (next.filter(v => !isCode(v)).length > CUSTOM_ALLERGY_MAX) {
            setToast(CUSTOM_ALLERGY_LIMIT_MESSAGE)
            return
        }
        setAllergies(next)
        const notice = group && allergyGroupNotice(label, group)
        if (notice) setToast(notice)
    }
    const { setTitle, resetHeader, setRightElement } = useHeader()
    const { mutate: save, isPending } = useSaveMyProfile(
        () => navigate('/profile'),
        e => {
            // 다른 기기가 먼저 저장했다(E2E-03-E02). 덮어쓰지 않고 최신 값을 받아 칸을 다시 채운다.
            if (isStaleProfileError(e)) {
                setToast(STALE_PROFILE_MESSAGE)
                setFile(null)
                setPreviewUrl(null)
                refetch().then(r => {
                    // 다시 받지 못했으면 예전 값으로 다시 채우지 않는다(채워도 또 409)
                    if (r.isSuccess) setLoaded(false)
                    else
                        setToast(
                            '최신 내용을 불러오지 못했어요. 잠시 후 다시 들어와 주세요.'
                        )
                })
                return
            }
            // 이름·소개는 저장됐고 취향만 실패했다. 서버는 잠금 안에서 우리 버전을 확인한 뒤
            // 값이 바뀌었을 때만 +1 했으니, 같은 계산으로 기준 값을 맞춘다. 그래야 다시 누를 때
            // 내 저장끼리 409가 나 고친 취향이 지워지는 일이 없다.
            const partial = e as PartialSaveError
            const snap = base.current
            if (partial.profileSaved && snap) {
                const image = partial.savedImageUrl ?? null
                const changed =
                    snap.userName !== name.trim() ||
                    snap.bio !== bio.trim() ||
                    snap.profileImageUrl !== image
                if (changed && snap.version !== undefined) snap.version += 1
                snap.userName = name.trim()
                snap.bio = bio.trim()
                snap.profileImageUrl = image
                setFile(null)
            }
            setToast(
                isUploadFileError(e)
                    ? e.message
                    : preferenceSaveErrorMessage(
                          e,
                          '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
                      )
            )
        }
    )

    // 기존 값으로 한 번 채운다.
    useEffect(() => {
        // 캐시에 있던 예전 값으로 채우지 않도록 새로 받기가 끝난 뒤에 채운다
        if (!detail || loaded || isFetching) return
        const me = detail.data
        base.current = {
            version: me.version,
            preferenceRevision: me.preferenceRevision,
            profileImageUrl: me.profileImageUrl ?? null,
            userName: (me.userName ?? '').trim(),
            bio: (me.bio ?? '').trim(),
            items: [...me.likes, ...me.dislikes, ...me.allergies]
        }
        setName(me.userName ?? '')
        setBio(me.bio ?? '')
        setFavoriteFoods(likeLabels(me))
        setDislikedFoods(dislikeLabels(me))
        // 직접 입력 알레르기도 함께 채워야 저장할 때 지워지지 않는다(F07)
        setAllergies(allergyLabels(me))
        setLoaded(true)
    }, [detail, loaded, isFetching])

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl)
        }
    }, [previewUrl])

    const handleSave = async () => {
        const snap = base.current
        if (!snap || isPending) return
        const userName = name.trim()
        if (!userName) {
            setToast('이름을 입력해 주세요.')
            return
        }
        const known = knownLabelMap(snap.items)
        // 저장되지 않는 입력은 조용히 빼지 않고 알려서 고치게 한다(G1-04).
        // 옛 서버는 직접 입력한 좋아하는/못 먹는 음식을 저장하지 않으므로 그 값도 알린다.
        // 새 서버는 직접 입력을 저장하므로 두 칸에 같은 음식이 있는지만 저장 전에 본다.
        const unsavable = unsavableFoodMessage(
            favoriteFoods,
            dislikedFoods,
            known,
            canTypeFoods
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
        if (
            liked.custom.length > CUSTOM_FOOD_MAX ||
            disliked.custom.length > CUSTOM_FOOD_MAX
        ) {
            setToast(CUSTOM_FOOD_LIMIT_MESSAGE)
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
            profileImageUrl: snap.profileImageUrl,
            file,
            version: snap.version,
            preferenceRevision: snap.preferenceRevision,
            preferences: {
                likedCodes: liked.codes,
                dislikedCodes: disliked.codes.filter(
                    code => !liked.codes.includes(code)
                ),
                allergyCodes: allergy.codes,
                ...(canTypeFoods
                    ? {
                          customLikedFoods: liked.custom,
                          customDislikedFoods: disliked.custom.filter(
                              label => !liked.custom.includes(label)
                          )
                      }
                    : {}),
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

                    {/* 좋아하는 음식: 온보딩 "좋아하는 메뉴와 테마" 9개 */}
                    <div className="flex flex-col gap-8">
                        <h2
                            id="favoriteFoodsLabel"
                            className="text-body1-semibold text-black">
                            좋아하는 음식
                        </h2>
                        <p className="text-caption-medium text-gray-5">
                            선택한 음식과 맞는 메뉴를 추천에서 앞쪽에 보여 줘요.
                        </p>
                        <FoodChoiceChips
                            legendId="favoriteFoodsLabel"
                            options={PREFER_OPTIONS}
                            selected={favoriteFoods}
                            extra={notIn(favoriteFoods, PREFER_OPTIONS)}
                            onToggle={toggleIn(setFavoriteFoods)}
                            variant="good"
                        />
                        {canTypeFoods && (
                            <CustomFoodInput
                                placeholder="목록에 없으면 직접 입력하기"
                                label="목록에 없는 좋아하는 음식 직접 입력"
                                values={[]}
                                onAdd={label => addCustomFood('like', label)}
                                onRemove={() => {}}
                            />
                        )}
                    </div>

                    {/* 못 먹는 음식: 온보딩 알레르기 화면의 취향 항목 5개 */}
                    <div className="flex flex-col gap-8">
                        <h2
                            id="dislikedFoodsLabel"
                            className="text-body1-semibold text-black">
                            못 먹는 음식
                        </h2>
                        <p className="text-caption-medium text-gray-5">
                            선택한 음식이 들어간 메뉴는 추천에서 뒤로 보내요.
                        </p>
                        <FoodChoiceChips
                            legendId="dislikedFoodsLabel"
                            options={DISLIKE_CHOICES}
                            selected={dislikedFoods}
                            extra={notIn(dislikedFoods, DISLIKE_CHOICES)}
                            onToggle={toggleIn(setDislikedFoods)}
                            variant="bad"
                        />
                        {canTypeFoods && (
                            <CustomFoodInput
                                placeholder="목록에 없으면 직접 입력하기"
                                label="목록에 없는 못 먹는 음식 직접 입력"
                                values={[]}
                                onAdd={label => addCustomFood('dislike', label)}
                                onRemove={() => {}}
                            />
                        )}
                    </div>

                    {/* 알레르기: 온보딩 알레르기 화면의 재료 7개 + 직접 입력 */}
                    <div className="flex flex-col gap-8">
                        <h2
                            id="allergiesLabel"
                            className="text-body1-semibold text-black">
                            알레르기
                        </h2>
                        <p className="text-caption-medium text-gray-5">
                            선택한 재료가 들어간 메뉴는 추천에서 빼요.
                        </p>
                        <FoodChoiceChips
                            legendId="allergiesLabel"
                            options={ALLERGY_CHOICES}
                            selected={allergies}
                            extra={customAllergies}
                            onToggle={toggleAllergy}
                            variant="bad"
                        />
                        {/* 직접 입력한 항목은 위 칸에 x 칩으로 같이 보여 준다 */}
                        <CustomFoodInput
                            placeholder="목록에 없으면 직접 입력하기"
                            label="목록에 없는 알레르기 직접 입력"
                            values={[]}
                            onAdd={addCustomAllergy}
                            onRemove={() => {}}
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
