import { memberTag, sameNameIds } from '@/lib/memberTag'
import { ProgressBar } from '@/components/features/onboarding/ProgressBar'
import { useSocket } from '@/contexts/SocketContext'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
    announcementRouteDescriptionMap,
    announcementRouteTitleMap,
    announcementRouteVoteLimitMap,
    invitationRouteDescriptionMap,
    invitationRouteTitleMap,
    invitationRouteVoteLimitMap
} from '@/constants/onboardingRoute'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store'
import {
    STAGE_RESULT_KEY,
    formatRoomTime,
    routeTextByMatchType
} from './roomText'
import { EMPTY_RECENT_MENU_TITLE, allRecentMenusEmpty } from '@/lib/roomStep'
export function OnboardingHeader({
    isSkipable = false,
    subTitle = ''
}: {
    isSkipable?: boolean
    subTitle?: string
}) {
    const {
        finalStateMessage,
        finalState,
        stage,
        matchType,
        participants,
        initialState
    } = useSocket()
    const myId = useAuthStore(s => s.userId)
    // 진행 막대 아래 함께하는 친구 칩(시안 '@유가은'). 나는 빼고 보인다
    // 이름이 같은 사람이 있으면(나 포함) 칩에 구분 번호를 붙인다(C-05)
    const sameName = sameNameIds(
        participants.map(p => ({ id: p.userId, name: p.username }))
    )
    const friendNames = participants
        .filter(p => String(p.userId) !== String(myId))
        .filter(p => Boolean(p.username))
        .map(p => ({
            id: String(p.userId),
            name: sameName.has(String(p.userId))
                ? `${p.username} ${memberTag(p.userId)}`
                : p.username
        }))
    const [finalTags, setFinalTags] = useState<string[]>([])
    const pathname = useLocation()
    useEffect(() => {
        setFinalTags(
            Object.entries(finalStateMessage)
                .filter(
                    ([, value]) =>
                        value !== undefined &&
                        value !== '' &&
                        !(Array.isArray(value) && value.length === 0)
                )
                // 지금 정하는 중인 값은 붙이지 않는다. 주소 'location-vote'의 값 키는 'location'(16번 R-2)
                .filter(([key]) => {
                    const current = pathname.pathname.split('/')[2]
                    return key !== (STAGE_RESULT_KEY[current] ?? current)
                })
                .flatMap(([key, value]) => {
                    if (key === 'exclude-menu') {
                        return [(value as string[]).join(', ') + ' 제외']
                    }
                    // 초대방은 날짜 태그 옆에 정한 시간을 붙인다(17번 N3: 예전엔 스타일 없는 문단)
                    if (key === 'date' && matchType === 'invitation') {
                        const time = formatRoomTime(finalState?.time)
                        return time
                            ? [value as string, time]
                            : [value as string]
                    }
                    return [value as string]
                })
        )
        // 결정 결과(final-state-response)가 단계 전환보다 늦게 와도 태그에 반영한다(N2).
    }, [
        stage,
        finalStateMessage,
        finalState?.time,
        matchType,
        pathname.pathname
    ])

    // 훅은 위에서 한 번만 부르고, 문구 고르기는 값을 받는 순수 함수에 맡긴다(CQ-6)
    const textOf = (
        announcementMap: Record<string, string>,
        invitationMap: Record<string, string>
    ) =>
        routeTextByMatchType(
            matchType,
            pathname.pathname,
            announcementMap,
            invitationMap
        )
    // 모두 최근 메뉴 기록이 없으면 '또 먹어도 괜찮아요?'를 묻지 않는다(C-RM2)
    const nothingToExclude =
        pathname.pathname.split('/')[2] === 'exclude-menu' &&
        allRecentMenusEmpty(initialState)
    const title = nothingToExclude
        ? EMPTY_RECENT_MENU_TITLE
        : textOf(announcementRouteTitleMap, invitationRouteTitleMap)
    const description = textOf(
        announcementRouteDescriptionMap,
        invitationRouteDescriptionMap
    )
    const voteLimit = nothingToExclude
        ? ''
        : textOf(announcementRouteVoteLimitMap, invitationRouteVoteLimitMap)
    return (
        <div className="w-app mt-20 mb-20 -ml-20 flex flex-col gap-30">
            {/* 프로그레스 바 */}
            <ProgressBar />
            <div className="flex flex-col gap-10 px-20">
                <div className="flex flex-col gap-12">
                    {/* 함께하는 친구 칩 */}
                    {friendNames.length > 0 && (
                        <ul
                            aria-label="함께하는 친구"
                            className="flex flex-row flex-wrap gap-8">
                            {friendNames.map(({ id, name }) => (
                                <li key={id}>
                                    <FinalTag text={`@${name}`} />
                                </li>
                            ))}
                        </ul>
                    )}
                    {/* 태그 목록 */}
                    <div className="flex flex-row flex-wrap gap-8">
                        {finalTags.map(tag => (
                            <FinalTag
                                key={tag}
                                text={tag}
                            />
                        ))}
                    </div>
                    {/* 서브 타이틀 */}
                    {subTitle && (
                        <span className="text-body2-medium text-primary-700">
                            {subTitle}
                        </span>
                    )}
                    {/* 메인 타이틀 */}
                    {/* 제목이 없는 단계에 빈 제목을 남기지 않는다 */}
                    {title && (
                        <h1 className="text-title2-semibold whitespace-pre-line text-black">
                            {title}
                        </h1>
                    )}
                </div>
                <div className="flex flex-col gap-12">
                    {/* 투표 제한 수*/}
                    {voteLimit && (
                        <span className="text-primary-700 text-body2-medium">
                            {voteLimit}
                        </span>
                    )}
                    {/* 설명 */}
                    {description && (
                        <span className="text-caption-medium text-gray-6 max-w-[80%] break-keep whitespace-pre-line">
                            {description}
                        </span>
                    )}
                </div>
            </div>
            {/* 건너뛰기 버튼 */}
            {isSkipable && (
                <div className="bg-gray-6 absolute top-50 right-20 rounded-full px-10 py-3">
                    <span className="text-caption-medium text-white">
                        건너뛰기
                    </span>
                </div>
            )}
        </div>
    )
}

const FinalTag = ({ text }: { text: string }) => {
    return (
        <div
            className={cn(
                'rounded-12 box-border max-w-full bg-white px-6 py-5 break-words'
            )}
            style={{
                // @ts-expect-error: Non-standard CSS property used for text-box trimming support
                textBox: 'trim-both cap alphabetic'
            }}>
            <span className="text-caption-medium text-gray-7">{text}</span>
        </div>
    )
}
