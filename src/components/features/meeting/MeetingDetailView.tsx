import { formatMeetingClock, formatMeetingDate } from './meetingTime'
import { LocationGrayIcon, PeopleGrayIcon, TimeGrayIcon } from '@/assets/icons'
import { KebabButton } from '@/components/shared/KebabButton'
import { TagPerson } from '@/components/shared/TagPerson'
import { MemberTag } from '@/components/shared/MemberTag'
import { LoadError } from '@/components/shared/LoadState'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import { useBlockPicker } from '@/components/features/report/useBlockPicker'
import { useAuthStore } from '@/store'
import { nameWithTag, sameNameIds } from '@/lib/memberTag'
import {
    isCancelledMeeting,
    type MeetingCancelOutcome,
    type MeetingResponse
} from '@/apis/meeting'
import { MeetingCancelActions } from './MeetingCancelActions'
import { MeetingAttendanceActions } from './MeetingAttendanceActions'
import { MeetingPlaceMap } from './MeetingPlaceMap'
import { MeetingCalendarButton } from './MeetingCalendarButton'

// 밥약 상세(19번 V3). 시안(지도·식당 사진) 중 지도는 MeetingPlaceMap 이 맡는다(8번).
// 목록 카드와 같은 토큰으로 식당·장소·시각·참여자를 나눠 보이고 뒤로 가기를 아이콘 버튼으로 둔다.
export function MeetingDetailView({
    meeting,
    detail,
    isLoading,
    isError,
    notFound = false,
    onRetry,
    onCancelDone,
    notice
}: {
    meeting: MeetingResponse
    detail?: MeetingResponse
    isLoading: boolean
    isError: boolean
    // 지워진 밥약(404)은 다시 불러와도 안 되므로 다시 불러오기를 내지 않는다(CE-36)
    notFound?: boolean
    onRetry: () => void
    // 약속 취소·빠지기가 끝났을 때(#331)
    onCancelDone?: (outcome: MeetingCancelOutcome) => void
    // 화면 위에 잠깐 보일 안내(예: 약속을 취소했어요.)
    notice?: string
}) {
    // 상세가 오기 전에는 목록에서 받은 값을 먼저 보인다
    const data = detail ?? meeting
    // 함께한 사람 신고·차단(E-06). 공고로 만난 낯선 사람도 여기서 신고할 수 있다
    const { userId } = useAuthStore()
    const { openReport, reportUi } = useReportFlow()
    const { openBlock, blockUi } = useBlockPicker()
    const cancelled = isCancelledMeeting(data)
    const sameName = sameNameIds(
        data.participants.map(p => ({ id: p.userId, name: p.name }))
    )
    return (
        <div className="flex flex-col gap-20 py-16">
            {/* 머리(뒤로·'밥약 상세')는 다른 하위 화면과 같은 공통 Header 가 그린다(DS-27, DV1-5·DM5-10).
                뒤로 버튼은 MeetingPage 가 머리 왼쪽에 건다 */}
            {notice && (
                <p
                    role="status"
                    className="rounded-12 text-body2-medium text-gray-7 bg-white px-16 py-12 break-keep">
                    {notice}
                </p>
            )}
            {cancelled && !notice && (
                <p
                    role="status"
                    className="rounded-12 text-body2-semibold text-gray-7 bg-white px-16 py-12 break-keep">
                    취소된 밥약이에요.
                </p>
            )}
            {isError && notFound && (
                <p
                    role="alert"
                    className="text-body2-medium text-gray-6">
                    밥약 정보를 찾을 수 없어요. 취소됐을 수 있어요.
                </p>
            )}
            {isError && !notFound && (
                <LoadError
                    text="상세를 불러오지 못했어요."
                    onRetry={onRetry}
                    className="py-8"
                />
            )}
            <section
                aria-busy={isLoading}
                className="rounded-16 shadow-drop-1 flex flex-col gap-16 bg-white p-20 break-words">
                <div className="flex flex-col gap-4">
                    {data.restaurantType && (
                        <span className="text-caption-medium text-primary-700">
                            {data.restaurantType}
                        </span>
                    )}
                    <h2 className="text-title1-bold text-black">
                        {data.restaurant}
                        {cancelled && (
                            <span className="text-caption-medium text-gray-7 bg-gray-2 ml-8 rounded-full px-8 py-2 align-middle">
                                취소됨
                            </span>
                        )}
                    </h2>
                </div>
                <dl className="rounded-12 border-primary-400 flex flex-col gap-8 border p-16">
                    <div className="flex items-start gap-6 [&>svg]:shrink-0">
                        <dt>
                            <TimeGrayIcon aria-hidden="true" />
                            <span className="sr-only">시각</span>
                        </dt>
                        <dd className="text-body2-semibold min-w-0 text-black">
                            {/* 목록 카드와 같은 표기('1월 2일 오후 1:00', 정각에 '0분' 없음) */}
                            {`${formatMeetingDate(data.time)} ${formatMeetingClock(data.time)}`.trim()}
                        </dd>
                    </div>
                    <div className="flex items-start gap-6">
                        <dt>
                            <LocationGrayIcon aria-hidden="true" />
                            <span className="sr-only">장소</span>
                        </dt>
                        <dd className="text-body2-semibold min-w-0 text-black">
                            {data.location}
                        </dd>
                    </div>
                    <div className="flex items-start gap-6">
                        <dt>
                            <PeopleGrayIcon aria-hidden="true" />
                            <span className="sr-only">인원</span>
                        </dt>
                        <dd className="text-body2-semibold text-black">
                            {data.participants.length}명
                        </dd>
                    </div>
                </dl>
                {/* 약속 장소 지도(8번). 취소된 약속은 갈 곳이 없어 내지 않는다 */}
                {!cancelled && data.restaurant && (
                    <MeetingPlaceMap
                        restaurant={data.restaurant}
                        place={data.place}
                        isPast={data.isCompleted}
                    />
                )}
                <div className="flex flex-col gap-8">
                    <span className="text-caption-medium text-gray-5">
                        함께하는 친구
                    </span>
                    <span className="text-caption-regular text-gray-5">
                        밥약에서 불편한 일이 있었다면 이름 옆 ⋯에서 신고하거나
                        차단할 수 있어요.
                    </span>
                    <ul className="flex flex-wrap gap-8">
                        {data.participants.map((person, i) => (
                            <li
                                key={`${person.name}-${i}`}
                                className="flex items-center gap-4">
                                <TagPerson
                                    name={person.name}
                                    orange
                                />
                                {/* 이름이 같은 사람이 있으면 구분 번호(D-10) */}
                                {sameName.has(String(person.userId)) && (
                                    <MemberTag memberId={person.userId} />
                                )}
                                {/* 참석을 확인한 사람만 표시한다. 확인 안 한 사람에게는 아무 표시도 하지 않는다(#345) */}
                                {person.attended && (
                                    <span className="text-caption-medium text-primary-700">
                                        참석
                                    </span>
                                )}
                                {person.userId !== Number(userId) && (
                                    <KebabButton
                                        label={`${nameWithTag(person.name, person.userId, sameName)}님 더보기`}
                                        items={[
                                            {
                                                label: '신고하기',
                                                onSelect: () =>
                                                    openReport({
                                                        type: 'MEMBER',
                                                        id: person.userId,
                                                        context: 'meeting'
                                                    })
                                            },
                                            {
                                                label: `${nameWithTag(person.name, person.userId, sameName)}님 차단하기`,
                                                onSelect: () =>
                                                    openBlock({
                                                        memberId: person.userId,
                                                        name: nameWithTag(
                                                            person.name,
                                                            person.userId,
                                                            sameName
                                                        )
                                                    }),
                                                danger: true
                                            }
                                        ]}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
            {/* 달력에 넣기(C-UX13). 지난·취소된 약속은 스스로 숨는다 */}
            <MeetingCalendarButton meeting={data} />
            {/* 참석 확인(#345)도 상세가 온 뒤에만. 약속 시각 전·취소된 약속은 스스로 숨는다 */}
            {detail && <MeetingAttendanceActions meeting={detail} />}
            {/* 상세가 도착한 뒤에만 버튼을 보인다(목록 값만으로는 지금 할 수 있는지 모른다) */}
            {detail && onCancelDone && (
                <MeetingCancelActions
                    meeting={detail}
                    onDone={onCancelDone}
                />
            )}
            {reportUi}
            {blockUi}
        </div>
    )
}
