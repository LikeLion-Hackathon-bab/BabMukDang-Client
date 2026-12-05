import { EmptyViewIcon } from '@/assets/icons'

export function PostEmptyView() {
    return (
        <div className="flex h-full flex-col items-center justify-center">
            {/* 빈 화면은 다음 할 일을 알려 준다. 올리기는 오른쪽 아래 + 버튼 하나로 두고 여기서는 가리키기만 한다(DS-7) */}
            <div className="flex w-240 flex-col items-center justify-center gap-10">
                <EmptyViewIcon aria-hidden="true" />
                <span className="text-body1-semibold text-gray-8 text-center">
                    오늘은 아직 올라온 밥 인증이 없어요
                </span>
                <span className="text-caption-medium text-gray-5 text-center">
                    오른쪽 아래 + 사진 올리기 버튼으로 첫 끼를 올려 보세요
                </span>
            </div>
        </div>
    )
}
