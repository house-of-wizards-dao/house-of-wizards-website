import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { deviceSizes, imageSizes } = require("./src/config/image-sizes.json");
const {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} = require("next/constants");

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // The custom webpack hook disables this by default. Release compiler memory
    // before linting and type checking on Vercel's 8 GB build machines.
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
  },
  images: {
    // Responsive URLs point to files generated before the build, never an optimizer.
    loader: "custom",
    loaderFile: "./src/lib/images/static-loader.ts",
    deviceSizes,
    imageSizes,
  },
  async headers() {
    return [
      {
        source: "/images/generated/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/feed.xml",
        destination: "/api/feed.xml",
      },
    ];
  },
  webpack: (config, { isServer, webpack: webpackInstance }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
      // @opensea/sdk pulls `node:events`; webpack treats `node:` as an unhandled URI scheme before `resolve.alias` runs.
      config.plugins.push(
        new webpackInstance.NormalModuleReplacementPlugin(
          /^node:events$/,
          require.resolve("events"),
        ),
      );
    }
    config.resolve.alias = {
      ...config.resolve.alias,
      "@react-native-async-storage/async-storage": false,
      "pino-pretty": false,
    };

    return config;
  },
};

export default async (phase) => {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const { generateStaticImages } =
      await import("./scripts/generate-static-images.mjs");
    await generateStaticImages();
  }
  return nextConfig;
};
