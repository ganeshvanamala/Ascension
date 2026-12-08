import tseslint from 'typescript-eslint'

export default [
  { ignores: ['dist/**', 'test-results/**', '.browser-profile/**'] },
  ...tseslint.configs.recommended,
]
