import { defineConfig } from 'oxfmt';

export default defineConfig({
  singleQuote: true,
  printWidth: 120,
  sortImports: {
    groups: [
      ['value-builtin', 'type-builtin'],
      ['value-sibling', 'value-parent', 'type-sibling', 'type-parent'],
      ['value-index', 'type-index'],
      'unknown',
    ],
  },
});
