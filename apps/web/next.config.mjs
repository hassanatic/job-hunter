/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Compile the shared workspace package from source.
  transpilePackages: ["@job-hunter/shared"],
  // Keep heavy server-only deps out of the client/runtime bundle.
  serverExternalPackages: ["postgres", "@anthropic-ai/sdk", "@react-pdf/renderer", "unpdf"],
};

export default nextConfig;
