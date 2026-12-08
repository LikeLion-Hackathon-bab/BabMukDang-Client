import { EmptyState } from '@/components/shared/EmptyState'

export function PostEmptyView() {
    return (
        <div className="flex h-full flex-col items-center justify-center">
            {/* 빈 화면은 다음 할 일을 알려 준다. 올리기는 오른쪽 아래 + 버튼 하나로 두고 여기서는 가리키기만 한다(DS-7) */}
            <EmptyState
                className="w-240"
                title="오늘은 아직 올라온 밥 인증이 없어요"
                description="오른쪽 아래 + 사진 올리기 버튼으로 첫 끼를 올려 보세요"
            />
        </div>
    )
}
