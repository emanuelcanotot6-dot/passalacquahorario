/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Importa solo los íconos que se usan de lucide-react
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
}

export default nextConfig
