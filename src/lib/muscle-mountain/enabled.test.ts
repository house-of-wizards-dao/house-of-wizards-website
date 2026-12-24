/** @jest-environment node */
import { muscleMountainConfig } from "@/config/muscle-mountain";
import { muscleMountainEnabled } from "./enabled";

jest.mock("@/config/muscle-mountain", () => ({
  muscleMountainConfig: { enabled: false, address: null },
}));

const env = { ...process.env };

beforeEach(() => {
  process.env = { ...env, NODE_ENV: "production", VERCEL_ENV: "production" };
  muscleMountainConfig.enabled = false;
});
afterAll(() => {
  process.env = env;
});

it("stays hidden in production, even with the retired variable set", () => {
  process.env.MUSCLE_MOUNTAIN_ENABLED = "1";
  expect(muscleMountainEnabled()).toBe(false);
});

it("shows in production once the config enables it", () => {
  muscleMountainConfig.enabled = true;
  expect(muscleMountainEnabled()).toBe(true);
});

it("shows in Vercel previews", () => {
  process.env.VERCEL_ENV = "preview";
  expect(muscleMountainEnabled()).toBe(true);
});
