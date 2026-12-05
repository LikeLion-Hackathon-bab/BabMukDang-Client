import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// 화면 안정성 회귀 전용 설정(소켓 리스너 정리·오류 경계·중복 클릭·댓글 실패).
// 실행: npx vitest run -c vitest.stability.config.ts
export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    test: {
        environment: 'jsdom',
        include: [
            'src/pages/stability.test.tsx',
            'src/hooks/useRouteEnter.test.tsx',
            'src/hooks/useCarousel.center.test.tsx',
            'src/hooks/useBottomSheet.open.test.tsx',
            'src/apis/push.test.ts',
            'src/apis/article.like.test.ts',
            'src/apis/notification.readAll.test.ts',
            'src/contexts/SocketContext.test.tsx',
            'src/contexts/SocketContext.connectOnce.test.tsx',
            'src/contexts/SocketContext.connection.test.tsx',
            'src/contexts/SocketContext.connect.test.tsx',
            'src/contexts/SocketContext.stageSeq.test.tsx',
            'src/contexts/SocketContext.token.test.tsx',
            'src/components/features/onboarding/StageTimerBar.test.tsx',
            'src/components/features/notification/useOpenNotification.test.tsx',
            'src/components/shared/RestaurantCard.test.tsx',
            'src/components/layout/Header.test.tsx',
            'src/components/features/profile/ProfileSection.test.tsx',
            'src/components/features/meeting/MeetingCard.test.tsx',
            'src/components/features/matching/announcement/CloseAnnouncementCard.test.tsx',
            'src/components/features/matching/announcement/AddAnnouncementButton.test.tsx',
            'src/components/features/matching/announcement/MeetingTimeSelect.test.tsx',
            'src/components/features/matching/announcement/CloseAnnouncementButton.test.tsx',
            'src/components/features/meeting/MeetingCancelActions.test.tsx',
            'src/components/features/meeting/MeetingAttendanceActions.test.tsx',
            'src/pages/match-onboarding/voteRetryGuard.test.tsx',
            'src/pages/match-onboarding/MenuReroll.test.tsx',
            // 식당 맞춤 메뉴 안내·약속 장소 표시
            'src/pages/match-onboarding/MenuPlace.test.tsx',
            'src/components/shared/RestaurantCard.blank.test.tsx',
            // 식당 고르기 지도 번호 버튼(7번)
            'src/components/shared/RestaurantCard.map.test.tsx',
            'src/query/mealStatusQuery.test.tsx',
            'src/components/features/matching/announcement/seatAlert.ui.test.tsx',
            'src/pages/navigation/MatchingPage.deeplink.test.tsx',
            'src/components/features/onboarding/ChatModal.ack.test.tsx',
            'src/components/shared/ChatInput.test.tsx',
            'src/components/features/onboarding/RoomPeople.test.tsx',
            // 설정 화면과 그 아래 화면(탈퇴·알림 설정·약관·차단 목록),
            'src/pages/settings/**/*.test.tsx',
            // 신고 시트
            'src/components/features/report/**/*.test.tsx',
            // 관리자 화면
            'src/pages/admin/**/*.test.tsx',
            // 회원 검색·친구 요청함
            'src/pages/friends/**/*.test.tsx',
            'src/apis/mealSuggestion.test.ts',
            'src/components/features/home/post/MealSuggestionCard.test.tsx',
            // 마이페이지 아래 화면(내 식사 통계·지난 밥 인증 내역)
            'src/pages/profile/**/*.test.tsx'
        ]
    }
})
