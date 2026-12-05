import React, { ReactNode } from "react";
import { PostType, PostTypeName } from "../../../lib/types";
import "./BoardFeed.css";

const ALL_TYPES = Object.values(PostType);

export type BoardListControlsProps = {
  selectedTypes: PostType[];
  onTypesChange: (types: PostType[]) => void;
  children?: ReactNode;
};

const BoardListControls = ({
  selectedTypes,
  onTypesChange,
  children,
}: BoardListControlsProps) => {
  const allSelected = selectedTypes.length === 0;

  return (
    <div className="board-tabs" role="group" aria-label="Filter by type">
      <button
        type="button"
        className={`board-tab${allSelected ? " is-active" : ""}`}
        onClick={() => onTypesChange([])}
      >
        All
      </button>
      {ALL_TYPES.map((type) => {
        const active = selectedTypes.length === 1 && selectedTypes[0] === type;
        return (
          <button
            key={type}
            type="button"
            className={`board-tab${active ? " is-active" : ""}`}
            aria-pressed={active}
            onClick={() => onTypesChange([type])}
          >
            {PostTypeName.get(type)}
          </button>
        );
      })}
      {children}
    </div>
  );
};

export default BoardListControls;
