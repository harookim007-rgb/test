import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["pg"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' https://notion.so https://www.notion.so https://*.notion.so https://notion.site https://www.notion.site https://*.notion.site *",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
