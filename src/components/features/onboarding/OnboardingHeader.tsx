import { ProgressBar, TagPerson } from '@/components'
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
export function OnboardingHeader({
    isSkipable = false,
    subTitle = ''
}: {
    isSkipable?: boolean
    subTitle?: string
}) {
    const { participants, finalStateMessage, finalState, stage } = useSocket()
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
                .filter(
                    ([key, value]) => key !== pathname.pathname.split('/')[2]
                )
                .map(([key, value]) => {
                    if (key === 'exclude-menu') {
                        return (value as string[]).join(', ') + ' 제외'
                    }
                    return value as string
                })
        )
        // 결정 결과(final-state-response)가 단계 전환보다 늦게 와도 태그에 반영한다(N2).
    }, [stage, finalStateMessage, pathname.pathname])

    const title = getByMatchType(
        announcementRouteTitleMap,
        invitationRouteTitleMap
    )
    const description = getByMatchType(
        announcementRouteDescriptionMap,
        invitationRouteDescriptionMap
    )

    const voteLimit = getByMatchType(
        announcementRouteVoteLimitMap,
        invitationRouteVoteLimitMap
    )
    return (
        <div className="mt-20 mb-20 -ml-20 flex w-screen flex-col gap-30">
            {/* 프로그레스 바 */}
            <ProgressBar />
            <div className="flex flex-col gap-10 px-20">
                <div className="flex flex-col gap-12">
                    {/* 태그 목록 */}
                    <div className="flex flex-row flex-wrap gap-8">
                        {finalTags.map(tag => finalTag(tag))}
                    </div>
                    {/* 서브 타이틀 */}
                    {subTitle && (
                        <span className="text-body2-medium text-primary-500">
                            {subTitle}
                        </span>
                    )}
                    {/* 메인 타이틀 */}
                    <span className="text-title2-semibold whitespace-pre-line text-black">
                        {title}
                    </span>
                </div>
                <div className="flex flex-col gap-12">
                    {/* 투표 제한 수*/}
                    <span className="text-primary-500 text-body2-medium">
                        {voteLimit}
                    </span>
                    {/* 설명 */}
                    {description && (
                        <span className="text-caption-10 max-w-[80%] break-words text-gray-500">
                            {description}
                        </span>
                    )}
                </div>
            </div>
            {/* 건너뛰기 버튼 */}
            {isSkipable && (
                <div className="bg-gray-5 absolute top-50 right-20 rounded-full px-10 py-3">
                    <span className="text-caption-medium text-gray-200">
                        건너뛰기
                    </span>
                </div>
            )}
        </div>
    )
}

const getText = (map: any, pathname: string) => {
    return map[pathname.split('/')[2] as keyof typeof map]
}
const getByMatchType = (map1: any, map2: any) => {
    const { matchType } = useSocket()
    const { pathname } = useLocation()
    return matchType === 'announcement'
        ? getText(map1, pathname)
        : getText(map2, pathname)
}
const finalTag = (text: string) => {
    return (
        <div
            className={cn(
                'rounded-12 box-border max-w-full bg-white px-6 py-5 break-words'
            )}
            style={{
                // @ts-expect-error: Non-standard CSS property used for text-box trimming support
                textBox: 'trim-both cap alphabetic'
            }}>
            <span className="text-caption-medium text-gray-700">{text}</span>
        </div>
    )
}
