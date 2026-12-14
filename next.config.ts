import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  // 개발용 견본 화면 스위치. 늘 "0" 또는 "1"이라는 값으로 박아 넣어, 꺼져 있으면 견본 코드가 배포 파일에서 통째로 빠진다
  env: { NEXT_PUBLIC_ODO_DEV: process.env.NEXT_PUBLIC_ODO_DEV === "1" ? "1" : "0" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" }, // 틀이 넣어 준 그대로
    },
  },
};

export default nextConfig;
