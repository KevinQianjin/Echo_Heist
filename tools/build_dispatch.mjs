// Checked-in browser bundles keep local play and the single-file offline export independent of npm.
import {readFileSync, writeFileSync} from 'node:fs'
import {build} from 'esbuild'

const files = ['react', 'react-dom', 'scheduler', '@ui-sdk/core', '@ui-sdk/react',
  '@hugeicons/core-free-icons', '@hugeicons/react', 'tailwindcss']
const notices = ['Liquid Glass UI · https://github.com/bilalgursen/liquid-glass\n' + readFileSync('ui/liquid-glass/LICENSE', 'utf8')]
for (const name of files) {
  const root = 'node_modules/' + name
  const version = JSON.parse(readFileSync(root + '/package.json')).version
  notices.push(name + ' ' + version + '\n' + readFileSync(root + (name.startsWith('@hugeicons/') ? '/LICENSE.md' : '/LICENSE'), 'utf8'))
}
writeFileSync('dist/vendor/dispatch.LICENSE.txt', notices.join('\n\n'))
await build({
  entryPoints: ['ui/dispatch.tsx'], bundle: true, format: 'iife', globalName: 'EchoDispatch',
  define: {'process.env.NODE_ENV': '"production"'}, jsx: 'automatic', minify: true,
  target: 'es2022', charset: 'utf8', outfile: 'dist/dispatch.js', legalComments: 'none',
  banner: {js: '/*! Echo Heist · Liquid Glass by Bilal Abdullah Gürşen · licenses in vendor/dispatch.LICENSE.txt */'},
})
