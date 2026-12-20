/** @jest-environment node */
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { GET } from "./route";

jest.mock("@/lib/muscle-mountain/enabled", () => ({
  muscleMountainEnabled: jest.fn(() => true),
}));
const request = (query = "") =>
  GET(new Request("https://example.org/api/muscle-mountain/preview" + query));

it("only returns a name and ID from the catalog", async () => {
  expect(await request("?id=0").json()).toEqual([
    { name: "The Emissary", tokenId: "0" },
  ]);
  expect(request("?id=15999").status).toBe(200);
  for (const id of ["", "-1", "16000", "1.0", "01", "constructor"])
    expect(request("?id=" + id).status).toBe(400);
});

it("draws sixteen distinct Warriors and honors the feature flag", async () => {
  const response = request();
  const field: { tokenId: string }[] = await response.json();
  expect(field).toHaveLength(16);
  expect(new Set(field.map((w) => w.tokenId)).size).toBe(16);
  expect(response.headers.get("cache-control")).toBe("no-store");
  jest.mocked(muscleMountainEnabled).mockReturnValueOnce(false);
  expect(request().status).toBe(404);
});
