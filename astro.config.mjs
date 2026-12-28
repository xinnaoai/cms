import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  session: false,
  devToolbar: { enabled: false },
  server: { host: '127.0.0.1', port: 4321, allowedHosts: ['cms.test'] },
  security: { checkOrigin: true },
  vite: {
    plugins: [tailwindcss()],
    server: { strictPort: true },
    // 编辑器由很多小文件组成，启动时就准备好，避免第一次打开编辑页时加载失败
    optimizeDeps: { include: ['tinymce', 'tinymce/icons/default', 'tinymce/themes/silver', 'tinymce/models/dom', 'tinymce/plugins/*', 'tinymce/skins/ui/oxide/*.js', 'tinymce-i18n/langs8/zh-CN.js'] },
  },
});
