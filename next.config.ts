import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 관리자 앱(5001)은 빌드 폴더를 따로 써서 사용자 앱(5000)과 동시에 띄울 수 있게 한다
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
