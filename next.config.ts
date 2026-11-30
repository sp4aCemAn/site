
import type { NextConfig } from "next";

// GitHub Pages project sites live under a subpath (`/site`); Next needs
// `basePath` for its own asset URLs (`/_next/*`), not just the env var the
// site code reads (sitemap.ts, paths.ts). A trailing slash would be double
// applied, so strip it the way sitemap.ts does.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: "export",
  ...(basePath ? { basePath } : {}),
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  // Dev-only resources (/_next/* chunks, the HMR websocket, the error overlay)
  // are blocked unless the host typed in the browser is listed here. `*`
  // matches one dot-separated label, `**` matches the rest. localhost,
  // **.localhost and the server hostname are allowlisted by Next itself.
  allowedDevOrigins: [
    "0.0.0.0",
    "192.168.50.123", // this Mac on the LAN
    "192.168.50.*", // survives a DHCP change on the same subnet
    "**.local", // mDNS: http://<machine-name>.local:3000
  ],
};

export default nextConfig;

