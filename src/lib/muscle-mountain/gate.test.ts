import { gate } from "./gate";

it("follows the onchain gate through a minimum crossing and the countdown", () => {
  const signup = { status: "signup" as const, signupStart: 200, signupEnd: 0 };
  expect(gate(signup, 199)).toBe("scheduled");
  expect(gate(signup, 200)).toBe("recruiting");
  expect(gate({ ...signup, signupEnd: 86600 }, 300)).toBe("countdown");
  expect(gate({ ...signup, signupEnd: 86600 }, 86599)).toBe("countdown");
  expect(gate({ ...signup, signupEnd: 86600 }, 86600)).toBe("closed");
});
