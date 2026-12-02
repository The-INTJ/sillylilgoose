/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  distDir: process.env.GOOSE_BROWSER_TEST === '1' ? 'build/browser-test' : '.next',
  outputFileTracingExcludes: { '/*': ['.goose-preview/**', '.env*.local'] },
  // Required for @react-three/fiber and drei to work with Next.js
  transpilePackages: ['three', '@react-three/fiber', '@react-three/drei'],
};

module.exports = nextConfig;
