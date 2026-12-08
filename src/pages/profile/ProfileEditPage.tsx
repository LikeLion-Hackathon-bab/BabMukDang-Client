import { LoadingText } from '@/components/shared/LoadState'
import { cutText } from '@/lib/cutText'
import { ModifyIcon } from '@/assets/icons'
import { ActionToast, FoodChoiceChips, ProfileAvatar } from '@/components'
import {
    checkPickedFile,
    checkPickedImageReadable,
    isUploadFileError
} from '@/apis/upload'
import { useHeader } from '@/hooks'
import { useEffect, useRef, useState } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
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
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'

// 온보딩과 같은 선택지. 알레르기 화면의 12개를 저장되는 칸(알레르기·못 먹는 음식)에 맞게 나눈다.
const DISLIKE_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'dislike')
const ALLERGY_CHOICES = ALLERGY_OPTIONS.filter(o => o.kind === 'allergy')

const addLimitHint = (max: number) => `직접 추가는 ${max}개까지 할 수 있어요.`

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
    const customLikes = notIn(favoriteFoods, PREFER_OPTIONS)
    const customDislikes = notIn(dislikedFoods, DISLIKE_CHOICES)
    // 서버 한도는 코드가 없는 글자만 센다(addCustomAllergy·handleSave 와 같은 기준)
    const allergyCodeLabels = knownLabelMap(detail ? detail.data.allergies : [])
    const typedAllergyCount = customAllergies.filter(
        v => !allergyCodeLabels.has(v)
    ).length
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
    // 칸을 채운 그때 값과 다르면(사진 포함) 나가기 전에 묻는다(DS-16). 칩 순서는 따지지 않는다.
    const snapshotOf = (v: {
        name: string
        bio: string
        likes: string[]
        dislikes: string[]
        allergies: string[]
    }) =>
        JSON.stringify([
            v.name,
            v.bio,
            [...v.likes].sort(),
            [...v.dislikes].sort(),
            [...v.allergies].sort()
        ])
    const filled = useRef<string | null>(null)
    const dirty =
        loaded &&
        (file !== null ||
            snapshotOf({
                name,
                bio,
                likes: favoriteFoods,
                dislikes: dislikedFoods,
                allergies
            }) !== filled.current)
    const leaveGuard = useLeaveGuard(dirty)
    const { mutate: save, isPending } = useSaveMyProfile(
        () => {
            leaveGuard.release()
            navigate('/profile')
        },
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
        filled.current = snapshotOf({
            name: me.userName ?? '',
            bio: me.bio ?? '',
            likes: likeLabels(me),
            dislikes: dislikeLabels(me),
            allergies: allergyLabels(me)
        })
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
                className="text-body1-semibold text-primary-700 min-h-44 min-w-44"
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
            {leaveGuard.dialog}
            <div className="flex w-full flex-col pt-20 pb-40">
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

                {/* 기본 정보: 라벨은 입력칸 위에(모바일에서 입력 폭을 다 쓰고 시선이 한 줄로 내려간다) */}
                <div className="mt-24 flex flex-col gap-20">
                    <TextField
                        id="profileNameInput"
                        label="이름"
                        value={name}
                        max={6}
                        autoComplete="nickname"
                        onChange={v => setName(cutText(v, 6))}
                        placeholder="이름을 입력해 주세요."
                    />
                    <TextField
                        id="profileBioInput"
                        label="소개글"
                        value={bio}
                        max={150}
                        onChange={setBio}
                        placeholder="나를 한 줄로 소개해 주세요."
                    />
                </div>

                {/* 기본 정보와 음식 취향 사이 구분 띠. Layout 좌우 여백까지 채운다 */}
                <div
                    aria-hidden
                    className="bg-gray-1 -mx-20 my-32 h-8"
                />

                {/* 음식 취향 */}
                <div className="flex flex-col gap-32">
                    {/* 좋아하는 음식: 온보딩 "좋아하는 메뉴와 테마" 9개 */}
                    <FoodSection
                        id="favoriteFoodsLabel"
                        title="좋아하는 음식"
                        hint="선택한 음식과 맞는 메뉴를 추천에서 앞쪽에 보여 줘요.">
                        <FoodChoiceChips
                            legendId="favoriteFoodsLabel"
                            options={PREFER_OPTIONS}
                            selected={favoriteFoods}
                            extra={customLikes}
                            onToggle={toggleIn(setFavoriteFoods)}
                            variant="good"
                            add={
                                canTypeFoods
                                    ? {
                                          name: '좋아하는 음식',
                                          placeholder:
                                              '음식 이름을 입력해 주세요',
                                          onAdd: label =>
                                              addCustomFood('like', label),
                                          limitReached:
                                              customLikes.length >=
                                              CUSTOM_FOOD_MAX,
                                          limitMessage:
                                              addLimitHint(CUSTOM_FOOD_MAX)
                                      }
                                    : undefined
                            }
                        />
                    </FoodSection>

                    {/* 못 먹는 음식: 온보딩 알레르기 화면의 취향 항목 5개 */}
                    <FoodSection
                        id="dislikedFoodsLabel"
                        title="못 먹는 음식"
                        hint="선택한 음식이 들어간 메뉴는 되도록 추천하지 않아요.">
                        <FoodChoiceChips
                            legendId="dislikedFoodsLabel"
                            options={DISLIKE_CHOICES}
                            selected={dislikedFoods}
                            extra={customDislikes}
                            onToggle={toggleIn(setDislikedFoods)}
                            variant="bad"
                            add={
                                canTypeFoods
                                    ? {
                                          name: '못 먹는 음식',
                                          placeholder:
                                              '음식 이름을 입력해 주세요',
                                          onAdd: label =>
                                              addCustomFood('dislike', label),
                                          limitReached:
                                              customDislikes.length >=
                                              CUSTOM_FOOD_MAX,
                                          limitMessage:
                                              addLimitHint(CUSTOM_FOOD_MAX)
                                      }
                                    : undefined
                            }
                        />
                    </FoodSection>

                    {/* 알레르기: 온보딩 알레르기 화면의 재료 7개 + 직접 입력 */}
                    <FoodSection
                        id="allergiesLabel"
                        title="알레르기"
                        hint="선택한 재료가 들어간 메뉴는 추천에서 빼요.">
                        <FoodChoiceChips
                            legendId="allergiesLabel"
                            options={ALLERGY_CHOICES}
                            selected={allergies}
                            extra={customAllergies}
                            onToggle={toggleAllergy}
                            variant="bad"
                            add={{
                                name: '알레르기',
                                placeholder:
                                    '재료 이름을 입력해 주세요 (예: 복숭아)',
                                onAdd: addCustomAllergy,
                                limitReached:
                                    typedAllergyCount >= CUSTOM_ALLERGY_MAX,
                                limitMessage: addLimitHint(CUSTOM_ALLERGY_MAX)
                            }}
                        />
                    </FoodSection>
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

// 라벨이 위에 있는 한 줄 입력칸. 아래 오른쪽에 글자 수를 보여 준다(이름은 6자에서 말없이 잘리므로).
function TextField({
    id,
    label,
    value,
    max,
    onChange,
    placeholder,
    autoComplete = 'off'
}: {
    id: string
    label: string
    value: string
    max: number
    onChange: (value: string) => void
    placeholder: string
    autoComplete?: string
}) {
    return (
        <div className="flex flex-col">
            <label
                htmlFor={id}
                className="text-body2-semibold text-gray-7 mb-8">
                {label}
            </label>
            {/* iOS 사파리는 16px보다 작은 입력칸을 누르면 화면을 키운다. 글자는 16px(body1) */}
            <input
                id={id}
                type="text"
                value={value}
                maxLength={max}
                autoComplete={autoComplete}
                enterKeyHint="done"
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                aria-describedby={`${id}Count`}
                className="text-body1-medium rounded-12 border-gray-2 text-gray-8 placeholder:text-gray-4 focus:border-primary-main focus:ring-primary-main h-48 w-full min-w-0 border bg-white px-16 !outline-none focus:ring-1"
            />
            <p
                id={`${id}Count`}
                className="text-caption-medium text-gray-5 mt-6 self-end">
                <span className="sr-only">글자 수 </span>
                {value.length}/{max}
            </p>
        </div>
    )
}

function FoodSection({
    id,
    title,
    hint,
    children
}: {
    id: string
    title: string
    hint: string
    children: ReactNode
}) {
    return (
        <section className="flex flex-col">
            <h2
                id={id}
                className="text-body1-semibold text-gray-8">
                {title}
            </h2>
            <p className="text-caption-medium text-gray-5 mt-4 mb-12">{hint}</p>
            {children}
        </section>
    )
}
