import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  { ignores: ['node_modules/', 'coverage/'] },
  js.configs.recommended,
  tseslint.configs.strict,
  prettier,
);
