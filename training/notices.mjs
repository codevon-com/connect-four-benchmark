import { readFileSync, writeFileSync } from 'node:fs'
const deps = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@fontsource-variable/manrope',
  '@fontsource-variable/jetbrains-mono',
  'tailwindcss',
]
writeFileSync(
  'dist/licenses.txt',
  readFileSync('NOTICE.md', 'utf8') +
    '\n' +
    deps
      .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
      .join('\n') +
    readFileSync('LICENSE', 'utf8'),
)
