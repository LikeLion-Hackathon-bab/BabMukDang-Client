import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { ConfirmDialog } from '@/components/shared/SheetDialog'

// 조율방 단계 화면에서 나가는 길(DS-10). 머리 영역을 숨기는 몰입형 화면이라 시스템 뒤로가기 말고는 출구가 없었다.
// 나가도 방은 그대로 진행되고 알림함(진행 중인 대기실·알림 카드)에서 다시 들어올 수 있어 되돌릴 수 있는 동작이다.
// 준비를 마쳐 화면이 잠겨도(pointer-events-none) 이 버튼은 누를 수 있다.
// 그래서 확인 창 한 번만 묻고, 약속 자체를 그만두는 일(취소·철회)은 밥약 화면의 기존 흐름에 맡긴다.
export function RoomLeaveButton() {
    const navigate = useNavigate()
    const [open, setOpen] = useState(false)
    return (
        <>
            <button
                type="button"
                aria-label="조율방 나가기"
                onClick={() => setOpen(true)}
                className="text-gray-6 pointer-events-auto relative -m-4 flex items-center p-4 before:absolute before:-inset-10 before:content-['']">
                <X
                    aria-hidden="true"
                    className="size-20"
                    strokeWidth={2}
                />
            </button>
            {open && (
                <ConfirmDialog
                    title="조율방을 잠시 나갈까요?"
                    description="나가도 친구들과 정하는 건 계속돼요. 알림함에서 다시 들어올 수 있어요."
                    confirmText="나가기"
                    cancelText="계속 정하기"
                    onConfirm={() => {
                        setOpen(false)
                        // 알림함에서 뒤로가기로 입장 확인 없이 방에 다시 붙지 않게 기록을 바꾼다(SocketContext leaveTo 와 같음)
                        navigate('/noti', { replace: true })
                    }}
                    onClose={() => setOpen(false)}
                />
            )}
        </>
    )
}
