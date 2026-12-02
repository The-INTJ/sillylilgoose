import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'public/draco/**'],
  },
  ...nextCoreWebVitals,
];

export default config;
