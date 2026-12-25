import noticeSource from './AppNotice.vue?raw'
import confirmSource from './ConfirmDialog.vue?raw'
import { compileStyle, parse } from '@vue/compiler-sfc'
import { expect, it } from 'vitest'

// Colors come from the theme tokens (identity.scss), so these components need no dark
// overrides, and none of their rules can leak to the whole document.
it.each(['AppNotice', 'ConfirmDialog'])(
  'keeps %s colors on theme tokens, without document-wide dark rules',
  (name) => {
    const source = name === 'AppNotice' ? noticeSource : confirmSource
    const { descriptor } = parse(source)
    const css = compileStyle({
      source: descriptor.styles[0]!.content,
      filename: `${name}.vue`,
      id: 'test-theme',
      scoped: true,
    })
    expect(css.errors).toEqual([])
    expect(css.code).not.toMatch(/html\[data-theme=['"]?dark['"]?\]\s*\{/)
    expect(css.code).not.toMatch(/#[0-9a-f]{3,8}\b|:\s*(white|black)\b/i)
    expect(css.code).toContain('var(--ui-')
  },
)
