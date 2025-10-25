import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // 💡 Ação: Configuração Definitiva para o Ambiente Cloud Workstations
  allowedDevOrigins: [
    // 1. Permite o acesso local do Next.js.
    "http://localhost:6000",
    "http://localhost:9000",

    // 2. Permite todos os subdomínios do ambiente de desenvolvimento (o Workstation).
    "https://*.cloudworkstations.dev",
    "http://*.cloudworkstations.dev",
  ],

  // Mantemos o redirects para o 404 de tema, se ainda necessário,
  // mas garantimos a sintaxe correta e 'permanent: false'.
  async redirects() {
    return [
      {
        source: '/www/vscode-theme.css',
        destination: '/404', 
        permanent: false, 
      },
    ];
  },
};

export default nextConfig;