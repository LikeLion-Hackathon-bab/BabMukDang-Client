import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './owner.css'
import App from './App'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { OfflineNotice } from '@/components/shared/OfflineNotice'
import { setupNetworkStatus } from '@/lib/networkStatus'
import { registerOwnerSw } from '@owner/lib/ownerSw'

setupNetworkStatus()
// iOS 사파리에서 버튼 누름 반응(:active)이 보이게 한다(본 앱과 같다)
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <ErrorBoundary>
            <App />
            <OfflineNotice />
        </ErrorBoundary>
    </StrictMode>
)

registerOwnerSw()
