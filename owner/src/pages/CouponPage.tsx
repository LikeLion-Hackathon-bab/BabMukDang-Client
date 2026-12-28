import { MerchantPage } from '@/pages/merchant/MerchantPage'

// 쿠폰 코드 확인·승인과 오늘 내역은 본 앱 가맹점 화면을 그대로 쓴다
export function CouponPage() {
    return <MerchantPage showOwnerWebLink={false} />
}
