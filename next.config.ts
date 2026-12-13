import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: [
    '127.0.0.1',
    'localhost',
    '**.run.app',
    'ais-dev-bxpjbtsisogkkj6qhmesmu-317381839908.asia-southeast1.run.app',
    'ais-pre-bxpjbtsisogkkj6qhmesmu-317381839908.asia-southeast1.run.app',
  ],
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', '127.0.0.1:3000', 'localhost:8080', '*.run.app', '**.run.app'],
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
