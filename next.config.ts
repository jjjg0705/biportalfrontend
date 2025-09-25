import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "connect-src 'self' https://tableau.yingfu.cn https://bi.yingfu.cn http://localhost:*",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'", 
              "img-src 'self' data: https:",
              "font-src 'self' data:",
              "frame-src 'self' https://tableau.yingfu.cn"
            ].join('; ') + ';',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
