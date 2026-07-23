const eslint = require('@eslint/js')
const eslintConfigPrettier = require('eslint-config-prettier')
const prettier = require('eslint-plugin-prettier')
const globals = require('globals')

module.exports = [
  {
    ignores: ['node_modules/**', 'dist/**']
  },
  eslint.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: {
        ...globals.node,
        ...globals.es2021
      }
    },
    plugins: {
      prettier
    },
    rules: {
      'no-unused-vars': 'off',
      'prettier/prettier': 'error'
    }
  },
  eslintConfigPrettier
]
