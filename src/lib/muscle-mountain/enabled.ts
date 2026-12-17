// Shown in development, or in production once MUSCLE_MOUNTAIN_ENABLED=1.
export const muscleMountainEnabled = () =>
  process.env.NODE_ENV === "development" ||
  process.env.MUSCLE_MOUNTAIN_ENABLED === "1";
