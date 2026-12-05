import { useEffect, useId } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import type { FriendRequestBox, FriendRequestItem } from '@/apis/friends'
import { useFriendRequests } from '@/query/friendsQuery'
import { TabHeader } from '@/components/shared/TabHeader'
import { Avatar } from '@/components/shared/Avatar'
import { LoadError } from '@/components/shared/LoadState'
import {
    RelationButtons,
    friendProfilePath,
    type FriendProfileLinkState
} from '@/components/features/friend'
import { mutualFriendText } from '@/lib/friendRequestCopy'
import { MemberTag } from '@/components/shared/MemberTag'
import { formatReportDate } from '@/lib/reportCopy'
import { ListRowSkeleton, LoadingSkeleton } from '@/components/shared/Skeleton'

const TABS: { key: FriendRequestBox; label: string }[] = [
    { key: 'received', label: '받은 요청' },
    { key: 'sent', label: '보낸 요청' }
]

// 친구 요청함(/friends/requests?box=received|sent). 받은 요청은 수락·거절, 보낸 요청은 취소.
// 처리한 요청은 목록에서 바로 빠지고, 수락하면 친구 목록도 다시 받는다(useFriendAction).
export function FriendRequestsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('친구 요청')
        return () => resetHeader()
    }, [setTitle, resetHeader])
    const [params, setParams] = useSearchParams()
    const box: FriendRequestBox =
        params.get('box') === 'sent' ? 'sent' : 'received'
    const panelId = useId()

    return (
        <div className="w-app -ml-20 flex min-h-full flex-col bg-white pb-40">
            <TabHeader
                tabs={TABS}
                ariaLabel="친구 요청 종류"
                activeTab={box}
                onTabChange={tab =>
                    setParams(tab === 'sent' ? { box: 'sent' } : {}, {
                        replace: true
                    })
                }
            />
            <div
                id={panelId}
                role="tabpanel"
                aria-label={box === 'sent' ? '보낸 요청' : '받은 요청'}>
                <RequestList
                    key={box}
                    box={box}
                />
            </div>
        </div>
    )
}

function RequestList({ box }: { box: FriendRequestBox }) {
    const { data, isLoading, isError, refetch } = useFriendRequests(box)
    const list = data?.data ?? []
    const what = box === 'sent' ? '보낸 요청' : '받은 요청'
    if (isLoading)
        return (
            <LoadingSkeleton
                text={`${what}을 불러오는 중…`}
                className="px-20 pt-16">
                <ListRowSkeleton />
            </LoadingSkeleton>
        )
    if (isError && !data)
        return (
            <LoadError
                text={`${what}을 불러오지 못했어요.`}
                onRetry={() => refetch()}
            />
        )
    if (list.length === 0)
        return (
            <div className="flex flex-col items-center gap-12 px-20 py-60 text-center">
                <p className="text-body1-semibold text-gray-7">
                    {box === 'sent'
                        ? '보낸 친구 요청이 없어요.'
                        : '받은 친구 요청이 없어요.'}
                </p>
                <Link
                    to="/members/search"
                    className="text-body2-semibold text-primary-700 flex min-h-44 items-center px-12 underline underline-offset-2">
                    닉네임으로 친구 찾기
                </Link>
            </div>
        )
    return (
        <ul aria-label={`${what} 목록`}>
            {list.map(request => (
                <RequestRow
                    key={request.requestId}
                    box={box}
                    request={request}
                />
            ))}
        </ul>
    )
}

function RequestRow({
    box,
    request
}: {
    box: FriendRequestBox
    request: FriendRequestItem
}) {
    const mutual = mutualFriendText(request.mutualFriendCount)
    const state: FriendProfileLinkState = {
        nickname: request.nickname,
        profileImageUrl: request.profileImageUrl
    }
    const date = formatReportDate(request.createdAt)
    return (
        <li className="border-gray-2 flex min-h-64 items-center gap-12 border-b px-20 py-8">
            <Link
                to={friendProfilePath(request.memberId)}
                state={state}
                aria-label={`${request.nickname} 프로필 보기`}
                className="flex min-w-0 flex-1 items-center gap-12">
                <Avatar
                    url={request.profileImageUrl}
                    name={request.nickname}
                />
                <span className="flex min-w-0 flex-col">
                    <span className="text-body1-semibold flex min-w-0 flex-wrap items-baseline gap-x-4 text-black">
                        <span className="min-w-0 break-words">
                            {request.nickname}
                        </span>
                        <MemberTag memberId={request.memberId} />
                    </span>
                    <span className="text-caption-regular text-gray-5">
                        {[mutual, date].filter(Boolean).join(' · ')}
                    </span>
                </span>
            </Link>
            <RelationButtons
                memberId={request.memberId}
                nickname={request.nickname}
                relation={box === 'received' ? 'RECEIVED' : 'SENT'}
                requestId={request.requestId}
            />
        </li>
    )
}
