import React, { useState, useEffect, useRef } from "react";

import { getWSO } from "../../../lib/authSlice";
import { useAppSelector } from "../../../lib/store";
import { useNavigate, useParams, useSearchParams } from "react-router";

import DatePicker from "react-date-picker";
import "react-date-picker/dist/DatePicker.css";
import "react-calendar/dist/Calendar.css";
/// Keep this after the "react-date-picker" import so that this css style will take priority.
import "../../stylesheets/DatePicker.css";
import { PostType, PostTypeSingular } from "../../../lib/types";
import { boardApiType, boardThreadPath } from "./BulletinUtils";
import BoardBookPicker from "./BoardBookPicker";
import BoardImagePicker from "./BoardImagePicker";
import {
  BoardImage,
  BOARD_IMAGE_TYPES,
  checkImageFiles,
  MAX_BOARD_IMAGES,
} from "./BoardImages";
import {
  BoardBook,
  BOARD_INTENT_LABELS,
  intentsForType,
  isBoardIntent,
} from "./exchangeBooks";
import "./BoardFeed.css";

const MIN_POLL_OPTIONS = 2;
const POLL_SLOTS = 4;

const showErrors = (messages: string[]) => {
  // eslint-disable-next-line no-alert
  window.alert(messages.join("\n"));
};

const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);

const BulletinForm = () => {
  const wso = useAppSelector(getWSO);

  const params = useParams();
  const [searchParams] = useSearchParams();
  const navigateTo = useNavigate();

  const initialType =
    (params.type as PostType | undefined) ||
    (searchParams.get("type") as PostType | null) ||
    PostType.Announcements;

  const [title, updateTitle] = useState("");
  const [source, updateSource] = useState("");
  const [destination, updateDestination] = useState("");
  const [offer, updateOffer] = useState(false);
  const [startDate, updateStartDate] = useState(new Date());
  const [type, updateType] = useState<PostType>(
    Object.values(PostType).includes(initialType)
      ? initialType
      : PostType.Announcements
  );
  const [body, updateBody] = useState<string>("");
  const [pollEnabled, updatePollEnabled] = useState(false);
  const [pollOptions, updatePollOptions] = useState<string[]>(
    Array(POLL_SLOTS).fill("")
  );
  const [pollCloses, updatePollCloses] = useState<Date | null>(null);
  const [intent, updateIntent] = useState("");
  const [delayEnabled, updateDelayEnabled] = useState(false);
  const [bookEnabled, updateBookEnabled] = useState(false);
  const [book, updateBook] = useState<BoardBook | null>(null);
  const [bookCondition, updateBookCondition] = useState("");
  // loaded isbn|condition; edits only send book changes
  const [initialBookKey, updateInitialBookKey] = useState("");
  const [repliesEnabled, updateRepliesEnabled] = useState(true);
  const [opPostID, updateOpPostID] = useState<number | null>(null);
  const [existingImages, updateExistingImages] = useState<BoardImage[]>([]);
  const [removedImageIDs, updateRemovedImageIDs] = useState<number[]>([]);
  const [imageFiles, updateImageFiles] = useState<File[]>([]);
  const imageInput = useRef<HTMLInputElement>(null);
  const editing = Boolean(params.bulletinID);

  useEffect(() => {
    const loadThread = async () => {
      const threadID = Number(params.bulletinID);

      try {
        const response = await wso.boardService.getBoardThread(threadID);
        const thread = response.data;
        if (!thread) return;

        updateBody(thread.body ?? "");
        const op = thread.posts?.find((post) => post.isOP);
        if (op?.id) updateOpPostID(op.id);
        updateExistingImages(op?.images ?? []);
        updateRepliesEnabled(thread.repliesEnabled !== false);
        if (thread.type === PostType.Rides || thread.type === "ride") {
          updateType(PostType.Rides);
          updateSource(thread.ride?.source ?? "");
          updateDestination(thread.ride?.destination ?? "");
          updateOffer(Boolean(thread.ride?.offeringRide));
          updateStartDate(() => {
            if (thread.startsAt) return new Date(thread.startsAt);
            return new Date();
          });
        } else {
          if (thread.type === "discussion") {
            updateType(PostType.Discussions);
          } else if (
            Object.values<string>(PostType).includes(thread.type || "")
          ) {
            updateType(thread.type as PostType);
          }
          updateTitle(thread.title ?? "");
          if (thread.intent && isBoardIntent(thread.type, thread.intent)) {
            updateIntent(thread.intent);
          }
          if (thread.startsAt && new Date(thread.startsAt) > new Date()) {
            updateDelayEnabled(true);
          }
          if (thread.book?.book) {
            const condition = thread.book.condition ?? "";
            updateBook(thread.book.book);
            updateBookCondition(condition);
            updateBookEnabled(true);
            updateInitialBookKey(`${thread.book.book.isbn13}|${condition}`);
          }
          updateStartDate(() => {
            if (thread.startsAt) return new Date(thread.startsAt);
            return new Date();
          });
        }
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((error as any).errorCode === 403) {
          navigateTo("/403", { replace: true });
        }
      }
    };

    if (params.bulletinID) {
      loadThread();
    } else if (
      params.type &&
      Object.values<string>(PostType).includes(params.type)
    ) {
      updateType(params.type as PostType);
    }
  }, [wso, params.bulletinID, params.type, navigateTo]);

  const startDateField = () => {
    if (type !== PostType.Announcements || !delayEnabled) return null;

    return (
      <div className="field">
        <h5>
          <b>Show my post starting on</b>
        </h5>
        <DatePicker
          clearIcon={null}
          minDate={new Date()}
          value={startDate}
          onChange={(value) => {
            if (value instanceof Date) updateStartDate(value);
          }}
        />
      </div>
    );
  };

  // images attach to the opening post, so they upload after save
  const syncImages = async (threadID: number) => {
    if (removedImageIDs.length === 0 && imageFiles.length === 0) return;
    const failed: string[] = [];
    try {
      await Promise.all(
        removedImageIDs.map((id) => wso.boardService.deleteBoardPostImage(id))
      );
      let postID = opPostID;
      if (!postID) {
        const thread = (await wso.boardService.getBoardThread(threadID)).data;
        postID = thread?.posts?.find((post) => post.isOP)?.id ?? null;
      }
      if (!postID) return;
      for (const file of imageFiles) {
        try {
          // eslint-disable-next-line no-await-in-loop
          await wso.boardService.uploadBoardPostImage(postID, file);
        } catch (error) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          failed.push(`${file.name}: ${(error as any)?.message ?? error}`);
        }
      }
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      failed.push((error as any)?.message ?? String(error));
    }
    if (failed.length > 0) {
      showErrors(["Your post was saved, but some photos failed:", ...failed]);
    }
  };

  const addImageFiles = (picked: FileList | null) => {
    if (!picked) return;
    const slots = MAX_BOARD_IMAGES - existingImages.length - imageFiles.length;
    const { accepted, problems } = checkImageFiles(picked, slots);
    if (accepted.length > 0) updateImageFiles((prev) => [...prev, ...accepted]);
    if (problems.length > 0) showErrors(problems);
  };

  const imageCount = existingImages.length + imageFiles.length;

  const imagesField = () => {
    if (type === PostType.Rides || imageCount === 0) return null;
    return (
      <div className="field">
        <h5>
          <b>Photos</b>
        </h5>
        <BoardImagePicker
          existing={existingImages}
          files={imageFiles}
          onRemoveExisting={(id) => {
            updateExistingImages((prev) => prev.filter((i) => i.id !== id));
            updateRemovedImageIDs((prev) => [...prev, id]);
          }}
          onRemoveFile={(index) =>
            updateImageFiles((prev) => prev.filter((_, i) => i !== index))
          }
        />
      </div>
    );
  };

  const submitHandler: React.FormEventHandler<HTMLFormElement> = async (
    event
  ) => {
    event.preventDefault();

    if (!body.trim()) {
      showErrors(["Message is empty."]);
      return;
    }
    if (type !== PostType.Rides && !title.trim()) {
      showErrors(["Title is empty."]);
      return;
    }

    const isExchange = type === PostType.Exchanges;
    const intents = intentsForType(boardApiType(type));
    const hasIntent = intents.length > 0 && intents.includes(intent);
    if (intents.length > 0 && !hasIntent) {
      showErrors([
        isExchange
          ? "Choose selling, looking for, or trading."
          : "Choose lost or found.",
      ]);
      return;
    }
    const withBook = isExchange && bookEnabled && book?.isbn13;
    if (isExchange && bookEnabled && !withBook) {
      showErrors(["Pick a book or remove it."]);
      return;
    }
    const bookKey = withBook ? `${book.isbn13}|${bookCondition}` : "";

    const withPoll = type === PostType.Discussions && !editing && pollEnabled;
    const options = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (withPoll && options.length < MIN_POLL_OPTIONS) {
      showErrors([`Polls need at least ${MIN_POLL_OPTIONS} options.`]);
      return;
    }

    try {
      let response;
      const dateAdjusted = new Date(startDate.getTime() + 30000);
      const apiType = boardApiType(type);

      if (type === PostType.Rides) {
        const rideParams = {
          title: `${source} to ${destination}`,
          body,
          startsAt: dateAdjusted.toISOString(),
          repliesEnabled,
          ride: {
            offeringRide: offer,
            source,
            destination,
          },
        };
        response = params.bulletinID
          ? await wso.boardService.updateBoardThread(
              Number(params.bulletinID),
              rideParams
            )
          : await wso.boardService.createBoardThread({
              ...rideParams,
              type: apiType,
            });
      } else {
        const bulletinParams = {
          title,
          body,
          repliesEnabled,
          ...(type !== PostType.Discussions
            ? { startsAt: dateAdjusted.toISOString() }
            : {}),
          ...(hasIntent ? { intent } : {}),
          ...(withBook && bookKey !== initialBookKey
            ? { book: { isbn: book.isbn13 ?? "", condition: bookCondition } }
            : {}),
          ...(withPoll
            ? {
                poll: {
                  options,
                  ...(pollCloses
                    ? { closesAt: endOfDay(pollCloses).toISOString() }
                    : {}),
                },
              }
            : {}),
        };
        response = params.bulletinID
          ? await wso.boardService.updateBoardThread(
              Number(params.bulletinID),
              {
                ...bulletinParams,
                ...(initialBookKey && !withBook ? { removeBook: true } : {}),
              }
            )
          : await wso.boardService.createBoardThread({
              ...bulletinParams,
              type: apiType,
            });
      }

      const created = response?.data;
      if (created?.id) {
        await syncImages(created.id);
        navigateTo(
          boardThreadPath({
            ...created,
            type: created.type || apiType,
          })
        );
      }
    } catch (error) {
      console.log(error);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const e = error as any;
      if ("errors" in e) {
        showErrors(e.errors);
      } else {
        showErrors([e.message]);
      }
    }
  };

  const typeChips = () => {
    if (editing) return null;
    return (
      <div className="field">
        <h5>
          <b>Type</b>
        </h5>
        <div className="board-tabs" role="group" aria-label="Post type">
          {Object.values(PostType).map((t) => (
            <button
              key={t}
              type="button"
              className={`board-tab${type === t ? " is-active" : ""}`}
              aria-pressed={type === t}
              onClick={() => updateType(t)}
            >
              {PostTypeSingular.get(t)}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const rideSpecificFields = () => (
    <div className="board-form__row">
      <div className="field">
        <h5>
          <b>From</b>
        </h5>
        <input
          type="text"
          value={source}
          onChange={(event) => updateSource(event.target.value)}
        />
      </div>
      <div className="field">
        <h5>
          <b>To</b>
        </h5>
        <input
          type="text"
          value={destination}
          onChange={(event) => updateDestination(event.target.value)}
        />
      </div>
    </div>
  );

  const rideDateField = () => (
    <div className="board-form__row">
      <div className="field">
        <h5>
          <b>Date</b>
        </h5>
        <DatePicker
          value={startDate}
          onChange={(value) => {
            if (value instanceof Date) updateStartDate(value);
          }}
        />
      </div>
      <div className="field">
        <h5>
          <b>I&apos;m</b>
        </h5>
        <div className="board-tabs" role="group" aria-label="Ride direction">
          {[
            { label: "Requesting a ride", value: false },
            { label: "Offering a ride", value: true },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              className={`board-tab${offer === option.value ? " is-active" : ""}`}
              aria-pressed={offer === option.value}
              onClick={() => updateOffer(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const setPollOption = (index: number, value: string) =>
    updatePollOptions((prev) => prev.map((o, i) => (i === index ? value : o)));

  const pollFields = () => (
    <>
      <div className="field">
        <h5>
          <b>Poll options</b>
        </h5>
        <div className="board-poll-grid">
          {pollOptions.map((option, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <div className="board-poll-cell" key={index}>
              <input
                type="text"
                maxLength={255}
                placeholder={`Option ${index + 1}`}
                aria-label={`Option ${index + 1}`}
                value={option}
                onChange={(event) => setPollOption(index, event.target.value)}
              />
              {option ? (
                <button
                  type="button"
                  className="board-poll-clear"
                  aria-label={`Clear option ${index + 1}`}
                  onClick={() => setPollOption(index, "")}
                >
                  ×
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div className="field">
        <h5>
          <b>Poll closes (optional)</b>
        </h5>
        <DatePicker
          value={pollCloses}
          minDate={new Date()}
          onChange={(value) =>
            updatePollCloses(value instanceof Date ? value : null)
          }
        />
      </div>
    </>
  );

  const canPoll = type === PostType.Discussions && !editing;

  const optionChips = () => (
    <div className="field">
      <div className="board-tabs">
        <button
          type="button"
          className={`board-tab${repliesEnabled ? " is-active" : ""}`}
          aria-pressed={repliesEnabled}
          onClick={() => updateRepliesEnabled((prev) => !prev)}
        >
          {repliesEnabled ? "Replies enabled" : "Replies disabled"}
        </button>
        {type === PostType.Announcements ? (
          <button
            type="button"
            className={`board-tab${delayEnabled ? " is-active" : ""}`}
            aria-pressed={delayEnabled}
            onClick={() => {
              if (delayEnabled) updateStartDate(new Date());
              updateDelayEnabled(!delayEnabled);
            }}
          >
            {delayEnabled ? "Post delayed" : "+ Delay my post"}
          </button>
        ) : null}
        {type !== PostType.Rides ? (
          <button
            type="button"
            className="board-tab"
            disabled={imageCount >= MAX_BOARD_IMAGES}
            onClick={() => imageInput.current?.click()}
          >
            {imageCount >= MAX_BOARD_IMAGES ? "4 photos max" : "+ Add photos"}
          </button>
        ) : null}
        <input
          ref={imageInput}
          type="file"
          accept={BOARD_IMAGE_TYPES.join(",")}
          multiple
          className="board-file-input"
          onChange={(event) => {
            addImageFiles(event.target.files);
            event.target.value = "";
          }}
        />
        {canPoll ? (
          <button
            type="button"
            className={`board-tab${pollEnabled ? " is-active" : ""}`}
            aria-pressed={pollEnabled}
            onClick={() => updatePollEnabled((prev) => !prev)}
          >
            {pollEnabled ? "Poll added" : "+ Add a poll"}
          </button>
        ) : null}
      </div>
    </div>
  );

  const intentChips = () => {
    const intents = intentsForType(boardApiType(type));
    if (intents.length === 0) return null;
    return (
      <div className="field">
        <h5>
          <b>{type === PostType.Exchanges ? "I'm" : "I've"}</b>
        </h5>
        <div className="board-tabs" role="group" aria-label="Intent">
          {intents.map((value) => (
            <button
              key={value}
              type="button"
              className={`board-tab${intent === value ? " is-active" : ""}`}
              aria-pressed={intent === value}
              onClick={() => updateIntent(value)}
            >
              {BOARD_INTENT_LABELS[value]}
            </button>
          ))}
          {type === PostType.Exchanges ? (
            <button
              type="button"
              className={`board-tab${bookEnabled ? " is-active" : ""}`}
              aria-pressed={bookEnabled}
              onClick={() => updateBookEnabled((prev) => !prev)}
            >
              {bookEnabled ? "Exchanging a book" : "+ Exchanging a book"}
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  const pickBook = (picked: BoardBook | null) => {
    updateBook(picked);
    if (picked?.title && !title.trim()) updateTitle(picked.title);
  };

  const bookField = () => {
    if (type !== PostType.Exchanges || !bookEnabled) return null;
    return (
      <div className="field">
        <h5>
          <b>Book</b>
        </h5>
        <BoardBookPicker
          book={book}
          condition={bookCondition}
          onBookChange={pickBook}
          onConditionChange={updateBookCondition}
          onRemove={() => {
            updateBook(null);
            updateBookCondition("");
            updateBookEnabled(false);
          }}
        />
      </div>
    );
  };

  const titleField = () => {
    if (type === PostType.Rides) return null;
    return (
      <div className="field">
        <h5>
          <b>Title</b>
        </h5>
        <input
          type="text"
          value={title}
          onChange={(event) => updateTitle(event.target.value)}
        />
      </div>
    );
  };

  return (
    <article className="list-creation board-form">
      <section>
        <form onSubmit={submitHandler}>
          {typeChips()}
          {intentChips()}
          {bookField()}

          {type === PostType.Rides ? rideSpecificFields() : titleField()}
          {type === PostType.Rides ? rideDateField() : null}

          <div className="field">
            <h5>
              <b>Message</b>
            </h5>
            <textarea
              value={body}
              onChange={(event) => updateBody(event.target.value)}
            />
          </div>

          {type === PostType.Rides ? null : startDateField()}
          {optionChips()}
          {imagesField()}
          {canPoll && pollEnabled ? pollFields() : null}

          <div className="board-form__actions">
            <input
              type="submit"
              value="Submit"
              className="submit"
              data-disable-with="Submit"
            />
            <button
              type="button"
              className="board-text-btn"
              onClick={() =>
                window.history.state?.idx > 0
                  ? navigateTo(-1)
                  : navigateTo("/bulletin")
              }
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    </article>
  );
};

export default BulletinForm;
