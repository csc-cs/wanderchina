/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'plus.unsplash.com' },
    ],
  },
  // Dev proxy: /api/auth/* requests from the browser are transparently
  // forwarded to the local Spring Boot backend on :8080. This keeps the
  // requests same-origin from the browser's perspective, so no CORS
  // configuration is required on the backend in dev, and the httpOnly
  // `accessToken` cookie flows naturally browser ↔ Next.js ↔ Spring Boot.
  //
  // In prod, set NEXT_PUBLIC_API_BASE_URL to the backend origin and the
  // fetch wrapper in lib/api/auth.ts will bypass this rewrite entirely.
  async rewrites() {
    return [
      { source: '/api/auth/:path*', destination: 'http://localhost:8080/api/auth/:path*' },
      { source: '/api/posts/:path*', destination: 'http://localhost:8080/api/posts/:path*' },
    ];
  },
};

export default nextConfig;