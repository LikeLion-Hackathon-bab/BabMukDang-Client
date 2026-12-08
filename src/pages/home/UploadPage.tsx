import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigationType } from 'react-router-dom'

import { useArticleStore } from '@/store'
import { useBottomNav, useHeader } from '@/hooks'
import { MutalButton } from '@/components'
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'
import { mealTimeMap, mealTimeNow, mealTimeTextArr } from '@/constants/post'
import { useFriendMeals } from '@/query/friendsQuery'

export function UploadPage() {
    // 2단계(식당 찾기)에서 뒤로 돌아온 것(POP)이면 고른 값을 그대로 둔다. 새로 들어왔을 때만 비운다(FL-05).
    const navType = useNavigationType()
    const [returning] = useState(() => navType === 'POP')
    const {
        image: imageFile,
        mealDate,
        mealTime,
        setMealTime,
        taggedMemberIds,
        setTaggedMemberIds,
        visibility,
        setVisibility,
        draft
    } = useArticleStore()
    const isPrivate = visibility === 'PRIVATE'
    // 사진을 고른 뒤 다음 단계(식당 고르기) 말고 다른 곳으로 나가면 묻는다(DS-16)
    const leaveGuard = useLeaveGuard(Boolean(imageFile), {
        allowTo: ['/search-restaurant']
    })
    const [image, setImage] = useState<string | null>(null)
    const { showBottomNav, hideBottomNav } = useBottomNav()
    const { setTitle, resetHeader } = useHeader()
    const [isTagPickerOpen, setIsTagPickerOpen] = useState(false)
    const {
        data: friendMeals,
        isLoading: isFriendLoading,
        isError: isFriendError,
        refetch: refetchFriends
    } = useFriendMeals()
    // 시연용 친구(memberId<=0)는 실제 계정이 아니라 태그할 수 없다(12번 D-F3, Spring 도 400)
    const friends = (friendMeals?.data ?? []).filter(f => f.memberId > 0)
    const toggleTag = (memberId: number) => {
        setTaggedMemberIds(
            taggedMemberIds.includes(memberId)
                ? taggedMemberIds.filter(id => id !== memberId)
                : [...taggedMemberIds, memberId]
        )
    }
    useEffect(() => {
        if (!imageFile) return
        const reader = new FileReader()
        reader.onload = e => {
            setImage(e.target?.result as string)
        }
        reader.readAsDataURL(imageFile)
    }, [imageFile])

    type MealTime = keyof typeof mealTimeMap

    // 2단계에서 뒤로 돌아왔으면 고른 끼니를 그대로 둔다(FL-05). 밥약에서 이어 올리면 약속 끼니로,
    // 아니면 지금 한국 시각 끼니로 시작한다(D-01, D-04)
    const [mealTimeNumber, setMealTimeNumber] = useState<number>(() => {
        if (returning) {
            const i = mealTimeTextArr.findIndex(
                t => mealTimeMap[t as MealTime] === mealTime
            )
            if (i >= 0) return i
        }
        const fromDraft = mealTimeTextArr.findIndex(
            text => mealTimeMap[text as MealTime] === draft?.mealTime
        )
        if (draft?.mealTime && fromDraft >= 0) return fromDraft
        return Math.max(0, mealTimeTextArr.indexOf(mealTimeNow()))
    })
    useEffect(() => {
        setMealTime(mealTimeMap[mealTimeTextArr[mealTimeNumber] as MealTime])
    }, [mealTimeNumber])

    useEffect(() => {
        hideBottomNav()
        setTitle('사진 업로드')
        // 이전 업로드에서 고른 태그·공개 범위가 남지 않게 비운다. 밥약에서 이어 왔으면 함께한 친구로 채운다(D-01).
        // 2단계에서 돌아온 때는 고른 값을 그대로 둔다(FL-05).
        if (!returning) {
            setTaggedMemberIds(draft?.taggedMemberIds ?? [])
            setVisibility('FRIENDS')
        }
        return () => {
            showBottomNav()
            resetHeader()
        }
    }, [])
    // 새로 고침하거나 주소로 바로 들어오면 고른 사진이 없다. 빈 미리보기와 꺼진 버튼만 남던 화면 대신 홈으로 보낸다.
    if (!imageFile)
        return (
            <Navigate
                to="/"
                replace
            />
        )
    return (
        <div className="w-app absolute top-0 left-0 flex h-full flex-col items-start justify-between pt-55 pb-40">
            {leaveGuard.dialog}
            <div className="flex w-full flex-col gap-20">
                {image && (
                    <>
                        <img
                            className="aspect-square w-full overflow-hidden object-cover"
                            src={image}
                            alt="올릴 사진 미리보기"
                        />
                    </>
                )}
                {isPrivate ? (
                    <p className="text-body2-medium text-gray-6 px-20">
                        나만 보기 글에는 친구를 태그할 수 없어요.
                    </p>
                ) : (
                    <div className="flex w-full flex-wrap gap-10 px-20">
                        {taggedMemberIds.map(memberId => (
                            <TagPerson
                                key={memberId}
                                name={`@${
                                    friends.find(f => f.memberId === memberId)
                                        ?.userName ?? memberId
                                } ×`}
                                label="태그 해제"
                                onClick={() => toggleTag(memberId)}
                            />
                        ))}
                        <TagPerson
                            name="태그+"
                            label="친구 태그하기"
                            expanded={isTagPickerOpen}
                            onClick={() => setIsTagPickerOpen(open => !open)}
                        />
                    </div>
                )}
                {draft && !isPrivate && (
                    <p className="text-caption-medium text-gray-6 px-20 break-keep">
                        {draft.taggedMemberIds.length > 0
                            ? '함께 먹은 밥약의 친구와 끼니를 미리 채웠어요. 바꿔도 돼요.'
                            : '함께 먹은 밥약의 끼니를 미리 채웠어요. 바꿔도 돼요.'}
                    </p>
                )}
                {isTagPickerOpen && !isPrivate && (
                    <div className="w-full px-20">
                        {isFriendLoading ? (
                            <p
                                role="status"
                                className="text-body2-medium text-gray-5">
                                친구 목록을 불러오는 중…
                            </p>
                        ) : isFriendError && !friendMeals ? (
                            // 다시 불러올 방법이 없었다(CE-27).
                            <div className="flex items-center justify-between gap-12">
                                <p
                                    role="alert"
                                    className="text-body2-medium text-gray-6">
                                    친구 목록을 불러오지 못했어요.
                                </p>
                                <button
                                    type="button"
                                    className="text-body2-semibold text-gray-8 min-h-44 flex-none"
                                    onClick={() => refetchFriends()}>
                                    다시 불러오기
                                </button>
                            </div>
                        ) : friends.length === 0 ? (
                            <p className="text-body2-medium text-gray-6">
                                태그할 친구가 없어요.
                            </p>
                        ) : (
                            <ul
                                aria-label="태그할 친구"
                                className="rounded-12 flex max-h-200 flex-col overflow-y-auto bg-white">
                                {friends.map(friend => (
                                    <li key={friend.memberId}>
                                        <button
                                            type="button"
                                            aria-pressed={taggedMemberIds.includes(
                                                friend.memberId
                                            )}
                                            onClick={() =>
                                                toggleTag(friend.memberId)
                                            }
                                            className={`text-body1-semibold flex w-full px-16 py-10 text-left ${
                                                taggedMemberIds.includes(
                                                    friend.memberId
                                                )
                                                    ? 'bg-primary-100 text-primary-700'
                                                    : 'text-gray-7'
                                            }`}>
                                            {friend.userName}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>
            <div className="flex w-full flex-col items-start justify-center px-20">
                {/* 끼니 6개를 다 보이게 한다(D-04). 누를 때마다 바뀌는 숨은 순환 버튼은 다른 값이 있는지 몰랐다 */}
                <fieldset className="mb-12 w-full">
                    <legend className="text-body2-semibold mb-8 text-black">
                        끼니
                    </legend>
                    <div className="grid grid-cols-6 gap-6">
                        {mealTimeTextArr.map((text, i) => (
                            <label
                                key={text}
                                className={`text-body2-semibold has-focus-visible:outline-primary-700 flex min-h-44 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
                                    i === mealTimeNumber
                                        ? 'bg-primary-main text-white'
                                        : 'bg-gray-2 text-gray-7'
                                }`}>
                                <input
                                    type="radio"
                                    name="meal-time"
                                    value={text}
                                    checked={i === mealTimeNumber}
                                    onChange={() => setMealTimeNumber(i)}
                                    className="sr-only"
                                />
                                {text}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div className="mb-15 flex w-full gap-16">
                    <div className="rounded-12 bg-gray-2 flex w-full items-center justify-center py-8">
                        <span className="text-body1-semibold text-gray-7">
                            {mealDate}
                        </span>
                    </div>
                    <button
                        type="button"
                        aria-label={`공개 범위 ${isPrivate ? '나만 보기' : '친구 공개'}, 눌러서 바꾸기`}
                        className="rounded-12 bg-gray-2 flex min-h-44 w-full items-center justify-center py-8"
                        onClick={() =>
                            setVisibility(isPrivate ? 'FRIENDS' : 'PRIVATE')
                        }>
                        <span className="text-body1-semibold text-gray-7 text-nowrap">
                            {isPrivate ? '나만 보기' : '친구 공개'}
                        </span>
                    </button>
                </div>
                <UploadButton disabled={false} />
            </div>
        </div>
    )
}

function UploadButton({ disabled }: { disabled?: boolean }) {
    const handleJoin = () => {
        if (disabled) return
    }

    return (
        // 기록을 바꾸지 않고 쌓는다. 2단계에서 뒤로 가면 이 화면으로 돌아온다(FL-05)
        <Link
            to="/search-restaurant"
            className="w-full">
            <MutalButton
                text="다음 단계로 넘어가기"
                onClick={handleJoin}
                hasArrow={true}
            />
        </Link>
    )
}

function TagPerson({
    name,
    label,
    expanded,
    onClick
}: {
    name: string
    label: string
    expanded?: boolean
    onClick: () => void
}) {
    return (
        <button
            type="button"
            aria-label={`${name} ${label}`}
            aria-expanded={expanded}
            onClick={onClick}
            className="bg-gray-2 flex w-fit flex-col items-center justify-center rounded-full px-12 py-6">
            <span className="text-body1-semibold text-gray-7">{name}</span>
        </button>
    )
}
