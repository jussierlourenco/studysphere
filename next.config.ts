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
};

export default nextConfig;
