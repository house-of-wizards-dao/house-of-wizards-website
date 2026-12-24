import { muscleMountainConfig } from "@/config/muscle-mountain";

// Shown in development and Vercel previews, and in production once the config enables it.
export const muscleMountainEnabled = () =>
  process.env.NODE_ENV === "development" ||
  process.env.VERCEL_ENV === "preview" ||
  muscleMountainConfig.enabled;
