import path from "node:path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  reactStrictMode: true,
  // Next 16 blocks cross-origin dev-resource requests (HMR etc.) by default.
  // Allow the LAN IP so the demo can be opened from other devices in dev.
  allowedDevOrigins: ["192.168.0.186"],
  images: {
    remotePatterns: [
      // Sanity's image CDN — every image asset URL points here.
      { protocol: "https", hostname: "cdn.sanity.io" },
    ],
  },
  sassOptions: {
    // Resolve bare @use paths (e.g. "styles/utils") from /src.
    loadPaths: [path.join(process.cwd(), "src")],
    // Auto-inject variables/functions/mixins into every .scss entry.
    // utils.scss contains NO concrete rules, so nothing is duplicated.
    additionalData: `@use "styles/utils" as *;`,
  },
};

export default nextConfig;
