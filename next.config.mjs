/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/api/cv/generate": ["./src/lib/fonts/*.ttf"],
    "/api/cv/preview": ["./src/lib/fonts/*.ttf"],
    "/api/cv/payment/*": ["./src/lib/fonts/*.ttf"],
    "/api/admin/cvs/*": ["./src/lib/fonts/*.ttf"],
    "/api/webhooks/whatsapp": ["./src/lib/fonts/*.ttf"],
  },
  skipTrailingSlashRedirect: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
