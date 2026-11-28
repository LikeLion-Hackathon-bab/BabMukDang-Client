import { useCarousel } from '@/hooks'
import { PostResponse } from '@/apis/dto'
import { AnnouncementCard, EmptyAnnouncementCard } from './AnnouncementCard'
import { JoinButton } from './AnnouncementJoinButton'
import { useAuthStore } from '@/store'
import React, { useState } from 'react'
import { JoinCompleteModal } from '@/components'
import { useSubscribeAnnouncement } from '@/query'
import { enableWebPushFromUserGesture } from '@/lib/webPushOptIn'

const JOIN_COMPLETE_MODAL_ID = 'join-complete-modal'

export function AnnouncementCarousel({
    announcements
}: {
    announcements: PostResponse[]
}) {
    const { userId } = useAuthStore()
    // 내 공고는 하단 시트에서 다루므로 캐러셀 항목 수도 같은 목록으로 센다.
    const visibleAnnouncements = announcements.filter(
        announcement => announcement.author.authorId !== Number(userId)
    )
    const {
        containerRef,
        cardRef,
        translateX,
        currentIndex,
        isDragging,
        handleCardClick
    } = useCarousel({
        itemCount: visibleAnnouncements.length,
        threshold: window.innerWidth / 8,
        duration: 300,
        initialPosition: window.innerWidth / 2 - 280 / 2,
        clickThreshold: 5 // 5px 이내 움직임만 클릭으로 인정
    })
    const [selectedAnnouncement, setSelectedAnnouncement] =
        useState<PostResponse | null>(null)
    const { mutate: subscribeAnnouncement } = useSubscribeAnnouncement({
        onSuccess: () => {
            console.log('subscribeAnnouncement')
        },
        onError: () => {
            window.alert('알림을 신청하지 못했어요. 다시 시도해 주세요.')
        }
    })
    const handleJoined = (announcement: PostResponse) => {
        setSelectedAnnouncement(announcement)
        const modal = document.getElementById(JOIN_COMPLETE_MODAL_ID) as
            | (HTMLElement & { showPopover?: () => void })
            | null
        modal?.showPopover?.()
    }
    return (
        <div
            className="flex w-full flex-row overflow-hidden select-none"
            ref={containerRef}
            style={{
                cursor: isDragging ? 'grabbing' : 'grab'
            }}>
            {visibleAnnouncements.length > 0 ? (
                <div
                    className="flex flex-row gap-16"
                    style={{
                        transform: `translateX(${translateX}px)`,
                        transition: isDragging
                            ? 'none'
                            : 'transform 0.3s ease-out'
                    }}>
                    {visibleAnnouncements.map((announcement, index) => {
                        const isActive = index === currentIndex

                        // 중앙 카드와의 거리에 따른 스타일 계산
                        const scale = isActive ? 1 : 0.85
                        const opacity = isActive ? 1 : 0.6
                        const rotate = isActive
                            ? 0
                            : index < currentIndex
                              ? 10
                              : -10
                        const filter = isActive ? 'none' : 'blur(0.5px)'

                        return (
                            <div
                                key={announcement.postId}
                                className="z-100 flex w-280 flex-col gap-16 transition-all duration-300 ease-out"
                                style={{
                                    transform: `scale(${scale}) rotate(${rotate}deg)`,
                                    opacity: opacity,
                                    filter: filter,
                                    pointerEvents: isDragging ? 'none' : 'auto' // 드래그 중에는 클릭 방지
                                }}
                                onClick={e => handleCardClick(index, e)}
                                // 옆 카드는 키보드로도 가운데로 옮길 수 있게 버튼으로 노출한다(가운데 카드는 안의 참여하기 버튼을 쓴다).
                                role={isActive ? 'group' : 'button'}
                                aria-roledescription={
                                    isActive ? '공고 카드' : undefined
                                }
                                aria-label={`공고 ${index + 1}/${visibleAnnouncements.length}${isActive ? '' : ', 가운데로 보기'}`}
                                tabIndex={isActive ? undefined : 0}
                                onKeyDown={e => {
                                    if (
                                        isActive ||
                                        e.target !== e.currentTarget ||
                                        (e.key !== 'Enter' && e.key !== ' ')
                                    )
                                        return
                                    e.preventDefault()
                                    handleCardClick(
                                        index,
                                        e as unknown as React.MouseEvent
                                    )
                                }}>
                                <AnnouncementCard
                                    announcement={announcement}
                                    cardRef={
                                        cardRef as React.RefObject<HTMLDivElement>
                                    }
                                    index={index}
                                    currentIndex={currentIndex}
                                    isActive={isActive}
                                />
                                {isActive && (
                                    <JoinButton
                                        disabled={isDragging}
                                        announcement={announcement}
                                        setSelectedAnnouncement={handleJoined}
                                    />
                                )}
                            </div>
                        )
                    })}
                </div>
            ) : (
                <div
                    style={{
                        transform: `translateX(${translateX}px)`,
                        transition: isDragging
                            ? 'none'
                            : 'transform 0.3s ease-out'
                    }}>
                    <EmptyAnnouncementCard />
                </div>
            )}
            <JoinCompleteModal
                announcementId={selectedAnnouncement?.postId.toString() || ''}
                onAccept={() => {
                    if (selectedAnnouncement) {
                        subscribeAnnouncement(selectedAnnouncement.postId)
                    }
                    void enableWebPushFromUserGesture()
                }}
                id={JOIN_COMPLETE_MODAL_ID}
                title="참여하기가 완료되었습니다."
                description="최종 매칭이 완료되면 알림을 보내드릴게요."
                acceptText="알림 받기"
            />
        </div>
    )
}
