"use client";

import { useState } from "react";

export type MercavaEmbedProps = {
  dafRef: string;
  mercavaUrl: string;
  forceFallback?: boolean;
};

export function MercavaEmbed({
  dafRef,
  mercavaUrl,
  forceFallback = false,
}: MercavaEmbedProps) {
  const [failed, setFailed] = useState(false);
  const handleFrameError = () => setFailed(true);
  const showFallback = forceFallback || failed;

  if (showFallback) {
    return (
      <p className="mercava-embed-fallback form-note" role="status">
        Mercava embed unavailable.{" "}
        <a href={mercavaUrl} target="_blank" rel="noreferrer">
          Open {dafRef} in Mercava
        </a>
      </p>
    );
  }

  return (
    <div className="mercava-embed">
      <iframe
        className="mercava-embed-frame"
        title={`Mercava page for ${dafRef}`}
        src={mercavaUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        onError={handleFrameError}
        onErrorCapture={handleFrameError}
      />
    </div>
  );
}
