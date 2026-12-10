/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["jsdom"],
  outputFileTracingIncludes: {
    "/api/summarize": ["./node_modules/jsdom/**/*"],
  },
  poweredByHeader: false,
};

export default nextConfig;
