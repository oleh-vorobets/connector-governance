import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const noPackages = {
  regex: '^[^.]',
  message: 'domain and application are plain TypeScript: no packages.',
};
const noAdapters = {
  regex: '(^|/)adapters/',
  message: 'Imports point inward: adapters -> application -> domain.',
};
const noApplication = {
  regex: '(^|/)application/',
  message: 'domain may import only its own files.',
};

export default defineConfig(
  globalIgnores(['dist', 'coverage', 'src/generated']),
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.mjs'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'max-lines': ['error', { max: 200 }],
    },
  },
  {
    files: ['src/modules/*/{domain,application}/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Decorator',
          message: 'domain and application carry no decorators.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read configuration in an adapter or the module.',
        },
      ],
    },
  },
  {
    files: ['src/modules/*/domain/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [noPackages, noAdapters, noApplication] },
      ],
    },
  },
  {
    files: ['src/modules/*/application/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [noPackages, noAdapters] },
      ],
    },
  },
  prettier,
);
