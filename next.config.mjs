/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["mysql2"],
  poweredByHeader: false,
  // Hostinger's build servers have an older glibc that Next's native SWC binary can't load,
  // so compile with the bundled WebAssembly build of SWC instead.
  experimental: { useWasmBinary: true },
};
export default nextConfig;
