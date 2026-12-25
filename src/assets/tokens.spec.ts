import main from './main.scss?raw'
import identity from './identity.scss?raw'
import insights from './insights.scss?raw'
import { expect, it } from 'vitest'

// Colors only through the tokens defined in identity.scss (--ui-*, --chart-*), so both
// themes stay consistent. A literal is allowed only where a token is defined.
it.each([
  ['main.scss', main],
  ['identity.scss', identity],
  ['insights.scss', insights],
])('%s uses colors only through tokens', (_name, source) => {
  const literals = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !/^\s*--[\w-]+\s*:/.test(line))
    .filter((line) => /#[0-9a-f]{3,8}\b|:\s*(white|black)\b|\b(rgba?|hsla?)\(/i.test(line))
    .map((line) => line.trim())
  expect(literals).toEqual([])
})
