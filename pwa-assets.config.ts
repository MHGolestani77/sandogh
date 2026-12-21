import {defineConfig,minimal2023Preset as p} from '@vite-pwa/assets-generator/config'
const bg={resizeOptions:{background:'#073f4a'}}
export default defineConfig({preset:{...p,maskable:{...p.maskable,...bg},apple:{...p.apple,...bg}},images:['public/icon.svg']})
