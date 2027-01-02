import type { NextConfig } from "next";

const API_URL = process.env.API_URL || "http://localhost:8000";

// Pengajuan kampanye: 1 foto konteks + maks. 5 foto kerusakan, masing-masing maks. 10 MB
// (batas backend). 6 x 10 MB + overhead multipart.
const UPLOAD_LIMIT = "70mb";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (see frontend/Dockerfile).
  output: "standalone",
  experimental: {
    // Default 1 MB: terlalu kecil untuk upload foto lewat Server Action.
    serverActions: { bodySizeLimit: UPLOAD_LIMIT },
    // proxy.ts aktif di /dashboard/*; default 10 MB akan memotong body upload.
    proxyClientMaxBodySize: UPLOAD_LIMIT,
  },
  async rewrites() {
    // Foto kampanye disajikan backend di /uploads/...; diteruskan supaya
    // URL relatif dari API bisa langsung dipakai di <img>.
    return [{ source: "/uploads/:path*", destination: `${API_URL}/uploads/:path*` }];
  },
};

export default nextConfig;
