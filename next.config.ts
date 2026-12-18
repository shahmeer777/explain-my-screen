import type { NextConfig } from "next";

// Files the audit reads from disk at runtime, which the bundler can't see.
const auditFiles = ["./node_modules/axe-core/axe.min.js", "./node_modules/@sparticuz/chromium/bin/**"];

const nextConfig: NextConfig = {
  serverExternalPackages: ["playwright", "playwright-core", "axe-core", "sharp", "@sparticuz/chromium"],
  outputFileTracingIncludes: {
    "/api/audit": auditFiles,
    "/api/recheck": auditFiles,
  },
};

export default nextConfig;
