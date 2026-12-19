import type { NextConfig } from "next";

const FIREBASE_PUBLIC_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

const configuredEnvironment = process.env.NEXT_PUBLIC_APP_ENV?.trim().toLowerCase();
const isProductionBuild =
  configuredEnvironment === "production" ||
  (!configuredEnvironment && process.env.NODE_ENV === "production");

if (isProductionBuild) {
  const missing = FIREBASE_PUBLIC_KEYS.filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Production mode requires complete Firebase public configuration. Missing: ${missing.join(", ")}.`,
    );
  }
}

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/impression",
  assetPrefix: "/impression/",
  images: {
    unoptimized: true, // GitHub Pages doesn't support Next.js automatic image optimization
  },
};

export default nextConfig;
