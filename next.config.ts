import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev badge covers the player controls. Errors are still shown.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
