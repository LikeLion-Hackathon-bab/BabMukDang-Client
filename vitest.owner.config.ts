import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import svgr from 'vite-plugin-svgr'
import path from 'node:path'

// 사장님 웹(owner/) 시험. 본 앱 묶음(unit·stability·auth·regress)과 따로 돈다.
// 실행: npm run test:owner
export default defineConfig({
    plugins: [react(), svgr({ include: '**/*.svg?react' })],
    resolve: {
        alias: [
            {
                find: '@owner',
                replacement: path.resolve(__dirname, 'owner/src')
            },
            { find: '@', replacement: path.resolve(__dirname, 'src') }
        ]
    },
    test: {
        name: 'owner',
        environment: 'jsdom',
        include: ['owner/src/**/*.test.{ts,tsx}']
    }
})
