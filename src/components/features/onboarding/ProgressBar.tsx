import { useLocation, useParams } from 'react-router-dom'
import { roomStep } from '@/lib/roomStep'
import { RoomLeaveButton } from './RoomLeaveButton'

// 조율 진행 막대. 막대 아래 오른쪽에 '지금/전체' 단계를 숫자로 보인다(C-RM2).
// 단계 이름은 바로 아래 큰 제목이 말해 주므로 숫자만 쓴다.
export const ProgressBar = () => {
    const { pathname } = useLocation()
    const { matchType } = useParams<{
        matchType: 'announcement' | 'invitation'
    }>()
    const step = roomStep(matchType, pathname.split('/')[2])
    const ratio = step ? step.current / step.total : 0
    return (
        <div className="flex flex-col gap-6">
            <div
                className="relative flex flex-row"
                role="progressbar"
                aria-label="조율 단계"
                aria-valuemin={0}
                aria-valuemax={step?.total ?? 0}
                aria-valuenow={step?.current ?? 0}
                aria-valuetext={
                    step
                        ? `${step.total}단계 중 ${step.current}단계`
                        : undefined
                }>
                <div className="w-full border-5 border-gray-200"></div>
                <div
                    className="border-primary-500 absolute top-0 left-0 rounded-r-full border-5 duration-300"
                    style={{
                        width: `${ratio * 100}%`
                    }}></div>
            </div>
            {/* 왼쪽 나가기, 오른쪽 단계 숫자(DS-10) */}
            <div className="flex flex-row items-center justify-between px-20">
                <RoomLeaveButton />
                {step && (
                    <span
                        aria-hidden="true"
                        data-testid="room-step"
                        className="text-gray-5 text-[12px] leading-none tabular-nums">
                        {step.current}/{step.total}
                    </span>
                )}
            </div>
        </div>
    )
}
