import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {VitePWA} from 'vite-plugin-pwa'
const base = process.env.BASE_PATH || '/'
export default defineConfig({base, define:{__APP_VERSION__:JSON.stringify('1.0.'+(process.env.GITHUB_RUN_NUMBER||0))}, plugins:[react(), tailwind(), VitePWA({
  registerType:'prompt',
  pwaAssets:{image:'public/icon.svg'},
  manifest:{name:'صندوق وام خانوادگی',short_name:'صندوق',lang:'fa',dir:'rtl',display:'standalone',start_url:base,scope:base,theme_color:'#073f4a',background_color:'#073f4a'},
  workbox:{globPatterns:['**/*.{js,css,html,woff,woff2,png,svg,ico}']}
})]})
