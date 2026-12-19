import { NextResponse, type NextRequest } from "next/server";
import { getAddress, isAddress } from "viem";
import { logger } from "@/lib/logger";
import { muscleMountainEnabled } from "@/lib/muscle-mountain/enabled";
import { readWalletWarriors } from "@/lib/muscle-mountain/wallet";

export const dynamic = "force-dynamic";

// The Warriors a wallet holds and could send up the mountain.
export const GET = async (request: NextRequest) => {
  if (!muscleMountainEnabled())
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const address = request.nextUrl.searchParams.get("address") ?? "";
  if (!isAddress(address))
    return NextResponse.json(
      { error: "A wallet address is required." },
      { status: 400 },
    );
  const token = request.nextUrl.searchParams.get("tokenId");
  if (
    token !== null &&
    (!/^(0|[1-9]\d{0,4})$/.test(token) || Number(token) >= 16000)
  )
    return NextResponse.json({ error: "Invalid Warrior ID" }, { status: 400 });
  try {
    const warriors = await readWalletWarriors(
      getAddress(address),
      token === null ? undefined : BigInt(token),
    );
    return NextResponse.json(
      { warriors: warriors ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logger.error("Error in /api/muscle-mountain/wallet", error);
    return NextResponse.json(
      { error: "Could not read this wallet's Warriors. Try again shortly." },
      { status: 503 },
    );
  }
};
