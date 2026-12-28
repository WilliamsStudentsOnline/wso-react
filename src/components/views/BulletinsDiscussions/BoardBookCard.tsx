import React, { ReactNode } from "react";
import { Link } from "react-router";

import {
  BOOK_CONDITION_LABELS,
  BoardBook,
  bookListingsPath,
} from "./exchangeBooks";
import "./BoardFeed.css";

type BoardBookCardProps = {
  book: BoardBook;
  condition?: string;
  compact?: boolean;
  showLinks?: boolean;
  actions?: ReactNode;
};

const BoardBookCard = ({
  book,
  condition,
  compact = false,
  showLinks = false,
  actions,
}: BoardBookCardProps) => {
  const authors = book.authors?.filter(Boolean).join(", ");
  const conditionLabel = condition ? BOOK_CONDITION_LABELS[condition] : "";

  return (
    <div className={`board-book${compact ? " board-book--compact" : ""}`}>
      <div className="board-book__cover">
        {book.imageLink ? (
          <img src={book.imageLink} alt="" loading="lazy" />
        ) : null}
      </div>
      <div className="board-book__info">
        <span className="board-book__title">
          {book.title}
          {!compact && book.subtitle ? `: ${book.subtitle}` : ""}
        </span>
        {authors ? (
          <span className="board-book__authors">{authors}</span>
        ) : null}
        <span className="board-book__meta">
          {[
            conditionLabel,
            !compact ? book.publisher : "",
            !compact && book.isbn13 ? `ISBN ${book.isbn13}` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {showLinks ? (
          <span className="board-book__links">
            {book.id ? (
              <Link to={bookListingsPath(book.id)}>Other listings</Link>
            ) : null}
            {book.infoLink ? (
              <a href={book.infoLink} target="_blank" rel="noreferrer">
                Google Books
              </a>
            ) : null}
          </span>
        ) : null}
        {actions ? <span className="board-book__links">{actions}</span> : null}
      </div>
    </div>
  );
};

export default BoardBookCard;
