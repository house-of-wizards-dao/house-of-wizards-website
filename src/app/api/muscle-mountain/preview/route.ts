import { randomInt } from "node:crypto";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { warriorsWithTraitsMap } from "@/data/warriorsWithTraitsMap";

// Return only the requested names. The full catalog stays on the server.
export const GET = (request: Request) => {
  if (!muscleMountainEnabled()) return new Response(null, { status: 404 });
  const id = new URL(request.url).searchParams.get("id");
  const ids = new Set<string>();
  if (id !== null) {
    if (!/^(0|[1-9]\d{0,4})$/.test(id) || !warriorsWithTraitsMap[id])
      return Response.json({ error: "Invalid Warrior ID" }, { status: 400 });
    ids.add(id);
  } else {
    while (ids.size < 16) ids.add(String(randomInt(16000)));
  }
  return Response.json(
    Array.from(ids, (tokenId) => ({
      tokenId,
      name: warriorsWithTraitsMap[tokenId].name,
    })),
    { headers: { "Cache-Control": "no-store" } },
  );
};
