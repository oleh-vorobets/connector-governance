import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';
import boundaries from 'eslint-plugin-boundaries';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Imports go down this list only. A feature may not import another feature.
const layers = [
  'app',
  'features',
  'components',
  'hooks',
  'stores',
  'services',
  'lib',
];
const open = ['schemas', 'i18n', 'constants', 'utils', 'types', 'styles'];

const layerPolicies = layers.map((layer, index) => ({
  from: { element: { type: layer } },
  allow: {
    to: { element: { types: [...layers.slice(index + 1), ...open] } },
  },
}));

export default defineConfig(
  globalIgnores([
    '.next',
    'coverage',
    'playwright-report',
    'test-results',
    'next-env.d.ts',
    'src/services/schema.d.ts',
  ]),
  nextVitals,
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
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: true },
      'boundaries/elements': [
        { type: 'features', pattern: 'src/features/*' },
        ...[...layers, ...open]
          .filter((type) => type !== 'features')
          .map((type) => ({ type, pattern: `src/${type}` })),
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message:
            '{{ from.element.types.[0] }} may not import {{ to.element.types.[0] }}: imports go down the layers only.',
          policies: [
            ...layerPolicies,
            {
              from: { element: { types: open } },
              allow: { to: { element: { types: open } } },
            },
          ],
        },
      ],
    },
  },
  prettier,
);
