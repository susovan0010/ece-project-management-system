/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: '4mb',
    },
    outputFileTracingIncludes: {
      '/api/spellcheck': ['./node_modules/dictionary-en/**/*'],
    },
  },
};

export default nextConfig;
