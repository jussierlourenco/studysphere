import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https' as const,
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
  allowedDevOrigins: [
    "http://localhost:9002",
    "https://firebase-studio-1761306218640.cluster-57i2ylwve5fskth4xb2kui2ow2.cloudworkstations.dev",
    "https://6000-firebase-studio-1761306218640.cluster-57i2ylwve5fskth4xb2kui2ow2.cloudworkstations.dev",
    "https://9000-firebase-studio-1761306218640.cluster-57i2ylwve5fskth4xb2kui2ow2.cloudworkstations.dev",
  ],
};

export default nextConfig;
