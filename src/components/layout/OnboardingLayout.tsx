import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'

import { SocketProvider, useSocket } from '@/contexts/SocketContext'
import {
    ChatButton,
    ChatModal,
    ChatPreviewBubble,
    ToastMessage,
    OnboardingButton,
    OnboardingHeader,
    StageTimerBar
} from '@/components'
import { useHeader, useBottomNav } from '@/hooks'
import { LoadingText } from '@/components/shared/LoadState'
import { useChatUnread } from '@/hooks/useChatUnread'
import { useAuthStore } from '@/store'

export const OnboardingLayout = () => {
    const [isChatOpen, setIsChatOpen] = useState(false)
    const { hideHeader, resetHeader } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const navigate = useNavigate()
    const { matchType } = useParams<{
        matchType: 'announcement' | 'invitation'
    }>()

    const [stage, setStage] = useState('waiting')
    const isFirstStageEffect = useRef(true)
    useEffect(() => {
        hideHeader()
        hideBottomNav()
        isFirstStageEffect.current = true
        // navigate(`/${matchType}/${stage}`, {
        //     replace: true
        // })
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])
    useLayoutEffect(() => {
        // navigate(`/${matchType}/${stage}`, {
        //     replace: true
        // })
        if (isFirstStageEffect.current) {
            isFirstStageEffect.current = false
            return
        }
    }, [stage])
    return (
        <SocketProvider
            // 채팅은 끊긴 동안에도 쓸 수 있다. 쓴 줄은 '보내는 중'으로 두었다가 다시 붙으면 보낸다(C-QA2)
            unlocked={
                <>
                    <ChatDock
                        isChatOpen={isChatOpen}
                        onOpenChat={() => setIsChatOpen(true)}
                    />
                    <ChatModal
                        isOpen={isChatOpen}
                        onClose={() => setIsChatOpen(false)}
                    />
                </>
            }>
            <ContentBlocker onOpenChat={() => setIsChatOpen(true)} />
            <RoomActions />
            <ToastMessage />
            <SocketInner setStage={setStage} />
        </SocketProvider>
    )
}
// 완료 화면에는 더 고를 것이 없어 '선택을 완료할게요'·채팅 버튼을 숨긴다(시안 완료 화면은 '내 밥약에서 확인하기'만)
const RoomActions = () => {
    const { pathname } = useLocation()
    const page = pathname.split('/')[2]
    if (page === 'finish') return null
    return (
        <>
            {/* 버튼 뒤로 목록이 비쳐 글자가 겹쳐 보이지 않게 화면 바탕색으로 덮는다(시안 대조 27번 ②) */}
            <div
                aria-hidden="true"
                className={`${page === 'waiting' ? 'from-white' : 'from-gray-1'} inset-x-app pointer-events-none fixed bottom-0 z-40 h-130 bg-gradient-to-t from-75% to-transparent`}
            />
            <div className="inset-x-app fixed bottom-38 z-50 flex h-60 flex-row gap-20 rounded-full pr-94 pl-20">
                {/* Next Button */}
                <OnboardingButton />
            </div>
        </>
    )
}
// 채팅 버튼과 새 채팅 말풍선. 단계 화면이 잠겨도(끊김) 누를 수 있게 잠금 바깥에 둔다(C-QA2)
const ChatDock = ({
    isChatOpen,
    onOpenChat
}: {
    isChatOpen: boolean
    onOpenChat: () => void
}) => {
    const { pathname } = useLocation()
    const page = pathname.split('/')[2]
    const { socket, participants, notice } = useSocket()
    const myId = useAuthStore(s => s.userId)
    const { unread, previewLine } = useChatUnread({
        socket,
        isOpen: isChatOpen,
        myId,
        people: participants
    })
    if (page === 'finish') return null
    return (
        <div className="right-app-20 fixed bottom-38 z-50">
            {/* 새 채팅 미리보기. 채팅 버튼 위에 말풍선으로 잠깐 뜬다.
                동점·재추천 같은 안내 토스트가 떠 있으면 겹치지 않게 배지만 올린다 */}
            <ChatPreviewBubble
                line={previewLine}
                open={!notice && !isChatOpen}
                onClick={onOpenChat}
            />
            {/* Chat Button */}
            <ChatButton
                onClick={onOpenChat}
                isOpen={isChatOpen}
                unread={unread}
            />
        </div>
    )
}
const ContentBlocker = ({ onOpenChat }: { onOpenChat: () => void }) => {
    const { isSelfReady, socket, stageBanner } = useSocket()
    const { pathname } = useLocation()
    const isWaiting = pathname.split('/')[2] === 'waiting'
    const isFinish = pathname.split('/')[2] === 'finish'
    const navigate = useNavigate()
    return (
        // 대기실은 버튼 위 '준비한 친구 n/m명' 줄만큼 아래 여백을 더 둔다
        <div
            className={`${isWaiting ? 'pb-150' : 'pb-120'} ${isSelfReady ? 'pointer-events-none' : ''}`}>
            {!(isWaiting || isFinish) && (
                <>
                    <OnboardingHeader isSkipable={false} />
                    {/* 단계 마감(서버 기준)과 연장. 준비한 뒤에도 누를 수 있게 막힘을 푼다 */}
                    <div className="pointer-events-auto">
                        <StageTimerBar />
                        {/* 동점 다시 투표 안내. 토스트는 아래 목록을 가려서 여기에 남긴다(C-RM2) */}
                        {stageBanner && (
                            <div
                                role="status"
                                className="rounded-12 bg-primary-100 mb-20 flex flex-row items-center justify-between gap-12 px-16 py-12">
                                <p className="text-body2-medium text-gray-8 min-w-0 flex-1 break-keep">
                                    {stageBanner}
                                </p>
                                <button
                                    type="button"
                                    onClick={onOpenChat}
                                    className="text-body2-semibold text-primary-700 min-h-44 shrink-0">
                                    채팅 열기 ›
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}
            {socket ? (
                // 단계 화면 청크를 받는 동안 이 레이아웃(소켓 Provider)까지 함께 멈추지 않도록 여기서 기다린다
                <Suspense fallback={null}>
                    <Outlet />
                </Suspense>
            ) : (
                // 소켓이 없는 때는 로그인 갱신을 기다리는 중이다. 갱신이 실패하면 SocketContext가
                // 홈으로 보낸다. 그래서 오류 문구 대신 들어가는 중이라고 알린다(CE-30).
                <div className="flex w-full flex-col items-center gap-12 py-40">
                    <LoadingText
                        text="대기실에 들어가는 중…"
                        delay={false}
                        className="py-0"
                    />
                    <button
                        type="button"
                        className="text-body2-semibold text-gray-7 min-h-44 underline"
                        onClick={() => navigate('/')}>
                        홈으로 가기
                    </button>
                </div>
            )}
        </div>
    )
}
const SocketInner = ({ setStage }: { setStage: (stage: string) => void }) => {
    const { socket } = useSocket()
    const { matchType } = useParams<{
        matchType: 'announcement' | 'invitation'
    }>()
    useLayoutEffect(() => {
        if (!socket) return
        // 이름 있는 핸들러만 뗀다. 핸들러 없이 off하면 SocketContext의 화면 이동 핸들러까지 지워진다(리뷰 S5).
        const onStage = (data: { stage: string }) => setStage(data.stage)
        socket.on('stage-changed', onStage)
        return () => {
            socket.off('stage-changed', onStage)
        }
    }, [matchType, socket, setStage])
    return <></>
}
