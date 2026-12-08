import type { MeetingResponse } from '@/apis/meeting'
import { CardBobGraphic } from '@/assets/graphics'
import { MeetingSummary } from './MeetingCard'
import { MEETING_STEPS, meetingHeaderTitle, meetingStep } from './meetingStep'

// 다가오는 밥약 헤더(F67, 시안 1881:12892·header_meeting 3840:31351).
// 주황 바탕 안에 제목·그래픽, 다가오는 약속 카드(누르면 상세 F66), 진행 상태 막대(F67 확정 범위).
export function MeetingHeader({
    meeting,
    onClick
}: {
    meeting: MeetingResponse
    onClick: () => void
}) {
    const step = meetingStep(meeting)
    const title = meetingHeaderTitle(meeting)
    return (
        <section
            aria-label={title}
            className="-mx-20 flex flex-col gap-16 self-stretch bg-gradient-to-b from-[#FFAE93] to-[#FF7546] px-20 pt-48 pb-20">
            {/* 제목 + 밥그릇 그래픽. 360px 미만에서는 제목 자리를 위해 그래픽을 숨긴다 */}
            <div className="flex w-full items-center justify-between gap-8">
                <span className="text-title2-semibold min-w-0 break-keep text-white">
                    {title}
                    <br />
                    잊지 말고 만나요!
                </span>
                <CardBobGraphic
                    aria-hidden="true"
                    className="h-90 w-90 shrink-0 max-[359px]:hidden"
                />
            </div>

            {/* 다가오는 약속 카드: 목록 카드와 같은 모양 */}
            <button
                type="button"
                onClick={onClick}
                className="rounded-12 shadow-drop-1 flex w-full bg-white">
                <MeetingSummary meeting={meeting} />
            </button>

            {/* 진행 상태(F67): 확정 → '약속 잡기', 약속 날 → '만남', 약속 시각이 지나면 → '식사 완료'.
                이름표는 주황 바탕(#FF7546)에서 AA(4.5:1) 이상: 지난 단계 gray-8 6.4:1, 남은 단계 primary-900 4.9:1 */}
            <div className="flex w-full flex-col gap-6">
                <div
                    role="progressbar"
                    aria-label="밥약 진행 상태"
                    aria-valuemin={1}
                    aria-valuemax={MEETING_STEPS.length}
                    aria-valuenow={step}
                    aria-valuetext={MEETING_STEPS[step - 1]}
                    className="rounded-5 flex h-6 w-full items-center bg-white/50">
                    <div
                        className="bg-gray-7 rounded-5 h-6 transition-all"
                        style={{
                            // 이름표가 양 끝 정렬이라 단계 n 의 이름 위치는 (n-1)/(전체-1)
                            width: `${((step - 1) / (MEETING_STEPS.length - 1)) * 100}%`
                        }}
                    />
                </div>
                <div className="flex w-full justify-between">
                    {MEETING_STEPS.map((label, i) => (
                        <span
                            key={label}
                            className={`text-caption-medium ${
                                i < step
                                    ? 'text-gray-8 font-semibold'
                                    : 'text-primary-900'
                            }`}>
                            {label}
                        </span>
                    ))}
                </div>
            </div>
        </section>
    )
}
