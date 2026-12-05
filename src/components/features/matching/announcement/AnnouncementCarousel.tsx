import { useCarousel } from '@/hooks'
import { PostResponse } from '@/apis/dto'
import { AnnouncementCard, EmptyAnnouncementCard } from './AnnouncementCard'
import { JoinButton, type JoinOutcome } from './AnnouncementJoinButton'
import { useAuthStore } from '@/store'
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { JoinCompleteModal } from '@/components'
import { canAskWebPush, enableWebPushFromUserGesture } from '@/lib/webPushOptIn'
import { getAnnouncement } from '@/apis/announcement'
import {
    FINISHED_ROOM_NOTICE,
    enterWaitingRoom
} from '@/components/features/notification/useOpenNotification'
import { fillsLastSeat, isFullPost, joinCompleteContent } from './seatAlert'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { appWidth } from '@/lib/appFrame'

const JOIN_COMPLETE_MODAL_ID = 'join-complete-modal'

// 카드 폭 w-280 은 rem(17.5rem)이라 글자를 키우면 함께 커진다. 화면 폭-40px 를 넘지 않게 막고(20번 BV3),
// 가운데 정렬 위치도 실제 폭으로 계산한다. 폭 기준은 화면이 아니라 앱 틀(태블릿·PC에서는 가운데 휴대폰 폭, MB-05).
function carouselCardWidth() {
    const rootPx =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    return Math.min((280 / 16) * rootPx, appWidth() - 40)
}

export function AnnouncementCarousel({
    announcements,
    focusPostId
}: {
    announcements: PostResponse[]
    // 알림에서 들어온 공고(E2E-12 ?post=). 목록에 있으면 그 카드를 가운데로 옮긴다
    focusPostId?: number | null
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
        handleCardClick,
        goToIndex
    } = useCarousel({
        itemCount: visibleAnnouncements.length,
        threshold: appWidth() / 8,
        duration: 300,
        initialPosition: appWidth() / 2 - carouselCardWidth() / 2,
        clickThreshold: 5 // 5px 이내 움직임만 클릭으로 인정
    })
    const [selectedAnnouncement, setSelectedAnnouncement] =
        useState<PostResponse | null>(null)
    const [joinOutcome, setJoinOutcome] = useState<JoinOutcome>('joined')
    // 참여 완료 대화상자는 2xx 응답 뒤에만 DOM 에 넣고 연다. 미리 숨겨 둔 성공 문구가
    // 경합에서 진 사람 화면(409)에 읽히지 않게 한다(후보 E2E F32 회귀).
    // 이 참여로 마지막 자리가 찼는지(B-09). 참여 전 인원으로 먼저 정하고, 서버 공고를 다시 받아 맞춘다
    // (그사이 다른 사람이 들어오거나 나갔을 수 있다).
    const [full, setFull] = useState(false)
    const joinedPostRef = useRef<number | null>(null)
    const handleJoined = (
        announcement: PostResponse,
        outcome: JoinOutcome = 'joined'
    ) => {
        setJoinOutcome(outcome)
        setSelectedAnnouncement(announcement)
        const joined = outcome === 'joined'
        setFull(joined && fillsLastSeat(announcement))
        joinedPostRef.current = announcement.postId
        if (!joined) return
        getAnnouncement(announcement.postId)
            .then(res => {
                const fresh = res?.data
                if (
                    joinedPostRef.current === announcement.postId &&
                    fresh?.postId === announcement.postId
                )
                    setFull(isFullPost(fresh))
            })
            .catch(() => {})
    }
    // 대기실 입장은 알림함 입장 버튼과 같은 순서: 입장 API → 대기실 화면. 끝난 대기실이면 내 밥약으로
    const navigate = useNavigate()
    const enteringRef = useRef(false)
    const enterRoom = async (postId: number) => {
        if (enteringRef.current) return
        enteringRef.current = true
        try {
            const entered = await enterWaitingRoom(
                'announcement',
                String(postId)
            )
            setSelectedAnnouncement(null)
            if (entered) navigate(`/announcement/waiting/${postId}`)
            else
                navigate('/meeting', {
                    state: { notice: FINISHED_ROOM_NOTICE }
                })
        } catch {
            setSelectedAnnouncement(null)
            setJoinNotice(
                '대기실에 들어가지 못했어요. 알림함에서 다시 입장해 주세요.'
            )
        } finally {
            enteringRef.current = false
        }
    }
    // 카드 폭은 첫 그리기 뒤에야 잴 수 있다. 한 번 더 그린 뒤 알림의 공고 카드로 옮긴다(E2E-12)
    const [measured, setMeasured] = useState(false)
    useEffect(() => setMeasured(true), [])
    const focusIndex =
        focusPostId == null
            ? -1
            : visibleAnnouncements.findIndex(a => a.postId === focusPostId)
    const [focusedFor, setFocusedFor] = useState<number | null>(null)
    useEffect(() => {
        if (!measured || focusIndex < 0 || focusedFor === focusPostId) return
        goToIndex(focusIndex)
        setFocusedFor(focusPostId ?? null)
    }, [measured, focusIndex, focusPostId, focusedFor, goToIndex])
    // 참여 실패 안내. 경합에서 지면 목록을 다시 불러와 그 카드가 빠지므로,
    // 카드 안이 아니라 캐러셀이 들고 있다가 토스트로 보여 준다(C-F32).
    const [joinNotice, setJoinNotice] = useState<string | null>(null)
    const complete = joinCompleteContent({
        outcome: joinOutcome,
        full,
        canAskPush: canAskWebPush()
    })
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
                                className="z-100 flex w-280 max-w-[calc(var(--app-width)-40px)] shrink-0 flex-col gap-16 transition-all duration-300 ease-out"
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
                                        onJoinFailed={setJoinNotice}
                                    />
                                )}
                            </div>
                        )
                    })}
                </div>
            ) : (
                // 목록이 비면 캐러셀 위치(translateX)와 상관없이 가운데에 둔다(14번 A4)
                <div className="flex w-full justify-center">
                    <EmptyAnnouncementCard />
                </div>
            )}
            <ActionToast
                message={joinNotice}
                onClose={() => setJoinNotice(null)}
                durationMs={4000}
            />
            {selectedAnnouncement && (
                <JoinCompleteModal
                    open
                    onClose={() => setSelectedAnnouncement(null)}
                    announcementId={selectedAnnouncement.postId.toString()}
                    onAccept={() => {
                        if (complete.action === 'enter-room') {
                            void enterRoom(selectedAnnouncement.postId)
                            return
                        }
                        // 참여자에게는 매칭 완료 알림이 원래 간다. 여기서는 웹 푸시만 켠다(E2E-12:
                        // 예전에는 공고 구독도 만들었는데, 구독은 이제 남의 공고 빈자리 알림이다).
                        // 사용자 동작(푸시 알림 켜기) 안에서만 웹 푸시 권한을 묻는다(F87)
                        if (complete.action === 'enable-push')
                            void enableWebPushFromUserGesture()
                        // BaseModal 은 주 버튼으로 닫을 때 onClose 를 부르지 않는다. 여기서 비워야
                        // 다음 참여 성공 때 대화상자를 새로 띄운다(3차 리뷰 M1).
                        setSelectedAnnouncement(null)
                    }}
                    id={JOIN_COMPLETE_MODAL_ID}
                    title={complete.title}
                    description={complete.description}
                    acceptText={complete.acceptText}
                />
            )}
        </div>
    )
}
