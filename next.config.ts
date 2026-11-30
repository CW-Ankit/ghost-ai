import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Stage 1: Automatic component & hook memoization
  reactCompiler: true,

  // Stage 2: Prerender static shells + stream dynamic/auth sections
  cacheComponents: true,
  partialPrefetching: true,

  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
    ],
  },

  experimental: {
    // Runs React Compiler natively in Rust inside Turbopack (no Babel plugin needed)
    turbopackRustReactCompiler: true,
    // Reclaims stale Turbopack dev cache across sessions
    turbopackGc: true,
    // Compiles client-side dynamic import() calls (e.g., html-to-image) on demand
    turbopackLazyDynamicImports: true,
    // Tree-shakes large barrel exports not already auto-optimized by Next.js
    optimizePackageImports: ['@base-ui/react', '@liveblocks/react-ui'],
  },
};

export default nextConfig;