import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ModelsBoardPostImage } from "wso-api-client/lib/services/types";

import { useAppSelector } from "../../../lib/store";
import { getWSO } from "../../../lib/authSlice";

export type BoardImage = ModelsBoardPostImage;

export const MAX_BOARD_IMAGES = 4;
export const MAX_BOARD_IMAGE_BYTES = 10 * 1024 * 1024;
export const BOARD_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export const checkImageFiles = (picked: FileList | null, slots: number) => {
  const accepted: File[] = [];
  const problems = new Set<string>();
  Array.from(picked ?? []).forEach((file) => {
    if (!BOARD_IMAGE_TYPES.includes(file.type)) {
      problems.add(`${file.name} isn't a JPEG, PNG, WebP, or GIF.`);
    } else if (file.size > MAX_BOARD_IMAGE_BYTES) {
      problems.add(`${file.name} is over 10 MB.`);
    } else if (accepted.length >= slots) {
      problems.add(`Posts can have at most ${MAX_BOARD_IMAGES} photos.`);
    } else {
      accepted.push(file);
    }
  });
  return { accepted, problems: [...problems] };
};

// /pic needs auth, so images load as blobs
export const useBoardImageURLs = (ids: number[]): Record<number, string> => {
  const wso = useAppSelector(getWSO);
  const [urls, updateURLs] = useState<Record<number, string>>({});
  const key = ids.join(",");

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    const load = async () => {
      const entries = await Promise.all(
        key
          .split(",")
          .filter(Boolean)
          .map(async (id) => {
            try {
              const blob = await wso.boardService.getBoardImage(Number(id));
              const url = URL.createObjectURL(blob);
              created.push(url);
              return [Number(id), url] as const;
            } catch {
              return null;
            }
          })
      );
      if (cancelled) return;
      updateURLs(
        Object.fromEntries(
          entries.filter((e): e is readonly [number, string] => e !== null)
        )
      );
    };
    load();
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [wso, key]);

  return urls;
};

export const BoardImageViewer = ({
  urls,
  index,
  onChange,
}: {
  urls: (string | undefined)[];
  index: number | null;
  onChange: (index: number | null) => void;
}) => {
  const count = urls.length;
  useEffect(() => {
    if (index === null) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onChange(null);
      if (event.key === "ArrowRight") onChange((index + 1) % count);
      if (event.key === "ArrowLeft") onChange((index - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, count, onChange]);

  if (index === null) return null;
  const url = urls[index];
  // the scroll container would otherwise trap it under the navbar
  return createPortal(
    <div
      className="board-image-viewer"
      role="dialog"
      aria-label="Photo"
      onClick={() => onChange(null)}
    >
      {url ? <img src={url} alt="" /> : null}
    </div>,
    document.body
  );
};

const aspect = (image: BoardImage) =>
  image.width && image.height ? image.width / image.height : 1;

const BoardImages = ({ images }: { images: BoardImage[] }) => {
  const urls = useBoardImageURLs(images.map((image) => image.id ?? 0));
  const [open, updateOpen] = useState<number | null>(null);

  if (images.length === 0) return null;

  return (
    <>
      <div className="board-images">
        {images.map((image, index) => {
          const url = urls[image.id ?? 0];
          return (
            <button
              type="button"
              key={image.id}
              className="board-image"
              style={{ aspectRatio: aspect(image) }}
              onClick={() => updateOpen(index)}
              aria-label={`Open photo ${index + 1}`}
            >
              {url ? <img src={url} alt="" /> : null}
            </button>
          );
        })}
      </div>
      <BoardImageViewer
        urls={images.map((image) => urls[image.id ?? 0])}
        index={open}
        onChange={updateOpen}
      />
    </>
  );
};

export default BoardImages;
