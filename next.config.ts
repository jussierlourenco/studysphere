import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    allowedDevOrigins: [
        "http://localhost:6000",
        "https://*.cloudworkstations.dev",
        "http://*.cloudworkstations.dev",
    ],
  },
  async redirects() {
    return [
      {
        source: '/www/vscode-theme.css',
        destination: '/_next/static/css/null.css', // Redirect to a non-existent but valid-looking path
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
