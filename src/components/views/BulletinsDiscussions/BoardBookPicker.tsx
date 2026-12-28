import React, { useEffect, useRef, useState } from "react";

import { getWSO } from "../../../lib/authSlice";
import { useAppSelector } from "../../../lib/store";
import { Select } from "../../ui";
import BoardBookCard from "./BoardBookCard";
import {
  BOOK_CONDITIONS,
  BOOK_CONDITION_LABELS,
  BoardBook,
} from "./exchangeBooks";
import "./BoardFeed.css";

const MIN_QUERY = 2;
const DEBOUNCE_MS = 300;

type BoardBookPickerProps = {
  book: BoardBook | null;
  condition: string;
  onBookChange: (book: BoardBook | null) => void;
  onConditionChange: (condition: string) => void;
  onRemove: () => void;
};

const BoardBookPicker = ({
  book,
  condition,
  onBookChange,
  onConditionChange,
  onRemove,
}: BoardBookPickerProps) => {
  const wso = useAppSelector(getWSO);
  const [query, updateQuery] = useState("");
  const [results, updateResults] = useState<BoardBook[]>([]);
  const [status, updateStatus] = useState("");
  const latest = useRef(0);

  const trimmed = query.trim();
  const searching = trimmed.length >= MIN_QUERY;

  useEffect(() => {
    if (book || !searching) return undefined;
    latest.current += 1;
    const request = latest.current;
    updateStatus("Searching…");
    const timer = window.setTimeout(async () => {
      try {
        const response = await wso.boardService.searchBoardBooks({
          q: trimmed,
        });
        if (request !== latest.current) return;
        const found = response.data ?? [];
        updateResults(found);
        updateStatus(found.length === 0 ? "No books found." : "");
      } catch (error) {
        if (request !== latest.current) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        updateStatus((error as any)?.message ?? "Search failed.");
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [wso, trimmed, searching, book]);

  if (book) {
    return (
      <div className="board-book-picker">
        <BoardBookCard
          book={book}
          actions={
            <button type="button" className="board-text-btn" onClick={onRemove}>
              Remove
            </button>
          }
        />
        <label className="board-book-picker__condition">
          <span>Condition</span>
          <Select
            value={condition}
            options={[
              "Not specified",
              ...BOOK_CONDITIONS.map((c) => BOOK_CONDITION_LABELS[c]),
            ]}
            valueList={["", ...BOOK_CONDITIONS]}
            onChange={(event) => onConditionChange(event.target.value)}
          />
        </label>
      </div>
    );
  }

  return (
    <div className="board-book-picker">
      <input
        type="search"
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        placeholder="Search by title or ISBN"
        aria-label="Search books"
        value={query}
        onChange={(event) => updateQuery(event.target.value)}
      />
      {searching ? (
        <div className="board-book-results">
          {status ? (
            <p className="board-book-results__status" aria-live="polite">
              {status}
            </p>
          ) : null}
          <ul>
            {results.map((result) => (
              <li key={result.isbn13}>
                <button
                  type="button"
                  className="board-book-results__pick"
                  onClick={() => onBookChange(result)}
                >
                  <BoardBookCard book={result} compact />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};

export default BoardBookPicker;
