import React, { useEffect, useState } from "react";

import { BoardImage, BoardImageViewer, useBoardImageURLs } from "./BoardImages";

type Props = {
  existing: BoardImage[];
  files: File[];
  onRemoveExisting: (id: number) => void;
  onRemoveFile: (index: number) => void;
};

const BoardImagePicker = ({
  existing,
  files,
  onRemoveExisting,
  onRemoveFile,
}: Props) => {
  const existingURLs = useBoardImageURLs(existing.map((i) => i.id ?? 0));
  const [fileURLs, updateFileURLs] = useState<string[]>([]);
  const [open, updateOpen] = useState<number | null>(null);
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    updateFileURLs(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const tiles = [
    ...existing.map((image) => ({
      key: `e${image.id}`,
      url: existingURLs[image.id ?? 0],
      onRemove: () => onRemoveExisting(image.id ?? 0),
    })),
    ...files.map((file, index) => ({
      key: `f${index}-${file.name}`,
      url: fileURLs[index],
      onRemove: () => onRemoveFile(index),
    })),
  ];

  return (
    <div className="board-image-picker">
      {tiles.map((tile, index) => (
        <div className="board-image-picker__tile" key={tile.key}>
          <button
            type="button"
            className="board-image board-image--square"
            onClick={() => updateOpen(index)}
            aria-label={`Open photo ${index + 1}`}
          >
            {tile.url ? <img src={tile.url} alt="" /> : null}
          </button>
          <button
            type="button"
            className="board-text-btn"
            onClick={tile.onRemove}
          >
            Remove
          </button>
        </div>
      ))}
      <BoardImageViewer
        urls={tiles.map((tile) => tile.url)}
        index={open}
        onChange={updateOpen}
      />
    </div>
  );
};

export default BoardImagePicker;
