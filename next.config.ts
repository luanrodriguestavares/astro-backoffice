import type { NextConfig } from 'next';

const contentSecurityPolicy = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    // Loopback do Astro Desktop: recebe a sessão depois do login com Google no navegador.
    "form-action 'self' http://127.0.0.1:*",
    `script-src 'self' 'unsafe-inline' https://js.stripe.com https://www.youtube.com${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://api.stripe.com https://*.stripe.com${process.env.NODE_ENV === 'production' ? '' : ' ws: wss:'}`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://*.mediadelivery.net https://*.pandavideo.com.br https://*.pandavideo.com https://*.b-cdn.net",
].join('; ');

const nextConfig: NextConfig = {
    output: process.env.VINEXT_CLOUDFLARE === '1' ? undefined : 'standalone',
    transpilePackages: ['@astro/checkout-renderer'],
    poweredByHeader: false,
    reactStrictMode: true,
    async headers() {
        return [
            {
                source: '/:path*',
                headers: [
                    { key: 'Content-Security-Policy', value: contentSecurityPolicy },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=(), payment=()',
                    },
                    ...(process.env.NODE_ENV === 'production'
                        ? [
                              {
                                  key: 'Strict-Transport-Security',
                                  value: 'max-age=31536000; includeSubDomains',
                              },
                          ]
                        : []),
                ],
            },
        ];
    },
};

export default nextConfig;
