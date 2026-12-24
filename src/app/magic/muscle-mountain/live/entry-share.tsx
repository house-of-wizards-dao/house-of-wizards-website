"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MOUNTAIN_EVENT_NAME } from "@/lib/muscle-mountain/event-name";
import type { MountainWarrior } from "@/lib/muscle-mountain/warriors";
import { cn } from "@/lib/utils";
import { pixel } from "../pixel";
import { renderPoster } from "./poster";
import { CopyLink } from "./share";

type Entry = {
  warrior: MountainWarrior;
  signupOpen: boolean;
};

type Preview =
  | { kind: "drawing" }
  | { kind: "failed" }
  | { kind: "ready"; src: string; file: File; hasPortrait: boolean };

const ShareDialog = ({
  warrior: { tokenId, name, imageUrl },
  signupOpen,
  close,
}: Entry & { close: () => void }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview>({ kind: "drawing" });
  const [shareFailed, setShareFailed] = useState(false);
  const label = name.endsWith(`#${tokenId}`) ? name : `${name} #${tokenId}`;
  const url = new URL(`?warrior=${tokenId}`, window.location.href).href;
  const text = `I've officially entered ${label} into ${MOUNTAIN_EVENT_NAME.toUpperCase()}. 💪

One mountain. One crown. No skipping leg day.

${signupOpen ? "Who's joining me?" : "Follow the climb!"}`;
  const intent = new URL("https://x.com/intent/tweet");
  intent.search = new URLSearchParams({ text, url }).toString();

  // Prepare the file only for the open entry, before the tap that opens
  // the system share sheet. Waiting on artwork there can lose the gesture.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    let closed = false;
    let src: string | undefined;
    renderPoster(element, {
      kind: "entry",
      warrior: { name, imageUrl, tokenId },
    })
      .then((poster) => {
        if (closed) return;
        src = URL.createObjectURL(poster.file);
        setPreview({ kind: "ready", src, ...poster });
      })
      .catch(() => {
        if (!closed) setPreview({ kind: "failed" });
      });
    return () => {
      closed = true;
      element.close();
      if (src) URL.revokeObjectURL(src);
    };
  }, [tokenId, imageUrl, name]);

  const payload =
    preview.kind === "ready" ? { files: [preview.file], text, url } : null;
  return (
    <dialog
      ref={dialog}
      aria-label={`Share entry for ${label}`}
      onCancel={close}
      className="m-auto max-h-[92dvh] w-[min(28rem,92vw)] overflow-y-auto border-4 border-[#ffd27a] bg-[#1c1014] p-4 text-center text-sm text-[#f2efe8] backdrop:bg-black/80"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className={cn(pixel.pixelText, "text-lg uppercase text-[#ffd27a]")}>
          Share your entry
        </h3>
        <button type="button" className={pixel.button} onClick={close}>
          Close
        </button>
      </div>
      {preview.kind === "drawing" && (
        <p
          role="status"
          className="my-3 grid h-[min(50dvh,95vw)] place-items-center"
        >
          Making your poster…
        </p>
      )}
      {preview.kind === "failed" && (
        <p role="alert" className="my-4">
          The poster couldn’t be made. You can still share the link to {label}.
        </p>
      )}
      {preview.kind === "ready" && (
        <>
          <Image
            unoptimized
            src={preview.src}
            width={1080}
            height={1350}
            alt={`${label} officially entered in ${MOUNTAIN_EVENT_NAME}`}
            className="mx-auto my-3 h-auto max-h-[52dvh] w-auto max-w-full"
          />
          {!preview.hasPortrait && (
            <p role="status" className="mb-3">
              The portrait was unavailable. This poster uses the Warrior number.
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <a
          className={pixel.buttonOn}
          href={intent.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Share on X
        </a>
        {preview.kind === "ready" && (
          <a
            className={pixel.button}
            href={preview.src}
            download={preview.file.name}
          >
            Download poster
          </a>
        )}
        <CopyLink href={url} label="Copy link" />
        {payload &&
          typeof navigator.share === "function" &&
          navigator.canShare?.(payload) && (
            <button
              type="button"
              className={pixel.button}
              onClick={async () => {
                setShareFailed(false);
                try {
                  await navigator.share(payload);
                } catch (error) {
                  if (!(
                    error instanceof DOMException && error.name === "AbortError"
                  ))
                    setShareFailed(true);
                }
              }}
            >
              Share poster
            </button>
          )}
      </div>
      {shareFailed && (
        <p role="alert" className="mt-3">
          Couldn’t share the poster. Try downloading it instead.
        </p>
      )}
      {preview.kind !== "failed" && (
        <p className="mt-3 text-pretty text-[#f2efe8]/75">
          Download the poster first to attach it to your post on X.
        </p>
      )}
    </dialog>
  );
};

export const EntryShare = (entry: Entry) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        aria-haspopup="dialog"
        className={pixel.buttonOn}
        onClick={() => setOpen(true)}
      >
        Share entry
      </button>
      {open && <ShareDialog {...entry} close={() => setOpen(false)} />}
    </div>
  );
};
