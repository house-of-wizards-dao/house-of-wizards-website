import { notFound } from "next/navigation";
import { getPosterPageData } from "@/lib/server/poster-page";
import { posterFont } from "../../fonts";
import { PosterClient } from "./PosterClient";

export default async function PosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ collection: string; tokenId: string }>;
  searchParams: Promise<{ companions?: string | string[] }>;
}) {
  const { collection, tokenId } = await params;
  const { companions } = await searchParams;
  const data = getPosterPageData(collection, tokenId, companions);
  if (!data) notFound();

  return (
    <div className={posterFont.className}>
      <PosterClient data={data} fontFamily={posterFont.style.fontFamily} />
    </div>
  );
}
