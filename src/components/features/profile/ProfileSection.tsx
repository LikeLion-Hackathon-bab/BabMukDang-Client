import { ModalTrigger } from '@/components/shared/ModalTrigger'
import { ProfileAvatar } from '@/components/shared/ProfileAvatar'
import { GoodBadChip } from '@/components/shared/GoodBadChip'
import { ArrowForwardIcon, ModifyIcon } from '@/assets/icons'
import { useNavigate } from 'react-router-dom'
import { MemberTag } from '@/components/shared/MemberTag'

export function ProfileSection({
    profileImgUrl,
    name,
    description,
    likes,
    dislikes,
    allergies,
    isFriend,
    memberId
}: {
    profileImgUrl: string | null
    name: string
    description: string
    likes: string[]
    dislikes: string[]
    allergies: string[]
    isFriend: boolean
    // 이름 옆 구분 번호(C-05). 검색 결과·친구 목록의 번호와 같아 누구인지 맞춰 볼 수 있다
    memberId?: number | string | null
}) {
    const navigate = useNavigate()
    return (
        <section className="w-app -ml-20 flex flex-col items-center gap-12 bg-white px-20 py-20">
            <div className="flex flex-col items-center gap-7">
                <div className="bg-gray-2 relative size-60 rounded-full">
                    <ProfileAvatar
                        src={profileImgUrl}
                        label={`${name} 프로필 사진`}
                        className="size-60"
                    />
                    {!isFriend && (
                        <button
                            type="button"
                            aria-label="내 정보 수정"
                            className="bg-gray-1 absolute right-0 bottom-0 flex size-20 cursor-pointer items-center justify-center rounded-full before:absolute before:-inset-12 before:content-['']"
                            onClick={() => {
                                navigate('/profile-edit')
                            }}>
                            <ModifyIcon
                                aria-hidden="true"
                                className="size-10"
                            />
                        </button>
                    )}
                </div>

                <div className="flex max-w-full flex-col items-center gap-6 text-center break-words">
                    <div className="text-title2-semibold flex max-w-full flex-wrap items-baseline justify-center gap-x-6 text-black">
                        {/* 친구 밥그릇은 머리에 제목이 없어 이름이 화면 제목이다(C-AX3). 내 밥그릇은 머리 제목이 h1 */}
                        {isFriend ? (
                            <h1 className="min-w-0 break-words">{name}</h1>
                        ) : (
                            <span className="min-w-0 break-words">{name}</span>
                        )}
                        {memberId != null && <MemberTag memberId={memberId} />}
                    </div>
                    <div className="text-caption-medium text-gray-6">
                        {description}
                    </div>
                </div>
            </div>
            {/* 선호도 */}
            <ModalTrigger
                forId="profile-notify-modal"
                className="rounded-12 bg-gray-1 flex max-w-full items-center gap-10 p-12 [&>svg]:shrink-0">
                <div className="flex min-w-0 flex-col gap-8">
                    {/* 좋아하는 메뉴 */}
                    <div className="flex items-center gap-8">
                        <span className="text-caption-medium text-primary-700 shrink-0">
                            좋아해요!
                        </span>
                        <div className="flex min-w-0 flex-wrap justify-start gap-4">
                            {/* 고른 메뉴가 없으면 이름표만 덩그러니 남지 않게 '아직 없어요'(C-UX11) */}
                            {likes.length === 0 && <EmptyTaste />}
                            {likes.map(
                                (menu, index) =>
                                    index < 3 && (
                                        <GoodBadChip
                                            key={index}
                                            text={menu}
                                            isGood={true}
                                        />
                                    )
                            )}
                        </div>
                    </div>
                    {/* 못먹는 메뉴 */}
                    <div className="flex items-center gap-8">
                        <span className="text-caption-medium text-gray-6 shrink-0">
                            못 먹어요!
                        </span>
                        <div className="flex min-w-0 flex-wrap justify-start gap-4">
                            {dislikes.length + allergies.length === 0 && (
                                <EmptyTaste />
                            )}
                            {[...dislikes, ...allergies].map(
                                (menu, index) =>
                                    index < 3 && (
                                        <GoodBadChip
                                            key={index}
                                            text={menu}
                                            isGood={false}
                                        />
                                    )
                            )}
                        </div>
                    </div>
                </div>
                <ArrowForwardIcon />
            </ModalTrigger>
        </section>
    )
}

function EmptyTaste() {
    return <span className="text-caption-medium text-gray-5">아직 없어요</span>
}
