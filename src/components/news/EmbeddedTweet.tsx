"use client";

import { useEffect, useRef, useState } from "react";

type Widgets = {
  createTweet: (
    id: string,
    target: HTMLElement,
    options: { theme: "dark"; dnt: boolean; align: "center" },
  ) => Promise<HTMLElement | undefined>;
};

declare global {
  interface Window {
    twttr?: { widgets?: Widgets };
  }
}

let loading: Promise<Widgets> | undefined;

// Share one script across all news cards, including concurrent mounts.
const loadWidgets = () => {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr.widgets);
  loading ??= new Promise<Widgets>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://platform.x.com/widgets.js";
    script.async = true;
    const failed = () => {
      script.remove();
      loading = undefined;
      reject(new Error("X widgets unavailable"));
    };
    script.onerror = failed;
    script.onload = () => {
      if (window.twttr?.widgets) resolve(window.twttr.widgets);
      else failed();
    };
    document.head.append(script);
  });
  return loading;
};

export const EmbeddedTweet = ({ id }: { id: string }) => {
  const container = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<string>();

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    // Give each mount its own target so a late response cannot replace a newer post.
    const target = document.createElement("div");
    host.append(target);
    const embed = async () => {
      try {
        const widgets = await loadWidgets();
        if (!target.isConnected) return;
        const post = await widgets.createTweet(id, target, {
          theme: "dark",
          dnt: true,
          align: "center",
        });
        if (post && target.isConnected) setShown(id);
      } catch {
        // Keep the server-rendered link if a blocker or network error prevents embedding.
        target.remove();
      }
    };
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "undefined") {
      void embed();
    } else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer?.disconnect();
          void embed();
        },
        { rootMargin: "500px" },
      );
      observer.observe(host);
    }
    return () => {
      observer?.disconnect();
      target.remove();
    };
  }, [id]);

  return (
    <div>
      <div ref={container} />
      {shown !== id && (
        <a
          href={`https://x.com/i/status/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-400 hover:underline"
        >
          View post on X
        </a>
      )}
    </div>
  );
};
