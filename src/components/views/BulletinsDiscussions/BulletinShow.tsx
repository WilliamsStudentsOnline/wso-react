import React, { useState, useEffect, useRef } from "react";
import { Button, CommentCard, Line, Paragraph } from "../../ui";
import Markdown from "markdown-to-jsx/react";
import { boardMarkdownOptions } from "./boardMarkdown";
import DiscussionPost, { DiscussionPostSkeleton } from "./DiscussionPost";
import BoardPoll from "./BoardPoll";
import BoardBookCard from "./BoardBookCard";
import BoardImages, {
  BoardImage,
  BOARD_IMAGE_TYPES,
  checkImageFiles,
  MAX_BOARD_IMAGES,
} from "./BoardImages";
import BoardImagePicker from "./BoardImagePicker";
import "./BoardFeed.css";

import { useAppSelector } from "../../../lib/store";
import { getCurrUser, getWSO } from "../../../lib/authSlice";

import { Link, useNavigate, useParams } from "react-router";
import {
  BoardThread,
  boardFeedPathForType,
  boardThreadDate,
  boardThreadTitle,
  boardThreadTypeSingular,
} from "./BulletinUtils";

type BoardPost = NonNullable<BoardThread["posts"]>[number];

const showAlert = (messages: string[]) => {
  // eslint-disable-next-line no-alert
  window.alert(messages.join("\n"));
};

const BulletinShow = () => {
  const wso = useAppSelector(getWSO);
  const currUser = useAppSelector(getCurrUser);

  const params = useParams();
  const navigateTo = useNavigate();

  const [thread, updateThread] = useState<BoardThread | undefined>(undefined);
  const [posts, updatePosts] = useState<BoardPost[] | null>(null);
  const [reply, updateReply] = useState("");
  const [replyFiles, updateReplyFiles] = useState<File[]>([]);
  const replyImageInput = useRef<HTMLInputElement>(null);
  const [flagged, updateFlagged] = useState(false);

  const deleteHandler = async () => {
    // eslint-disable-next-line no-restricted-globals, no-alert
    const confirmDelete = confirm("Are you sure?");
    if (!confirmDelete) return;

    try {
      if (!thread?.id) {
        throw new Error("No thread ID found. Fail to delete.");
      }
      await wso.boardService.deleteBoardThread(thread.id);
      navigateTo(boardFeedPathForType(params.type || thread.type));
    } catch (error) {
      navigateTo("/error", { replace: true, state: { error } });
    }
  };

  const flagHandler = async () => {
    // eslint-disable-next-line no-restricted-globals, no-alert
    const confirmFlag = confirm("Flag this thread for moderator review?");
    if (!confirmFlag || !thread?.id) return;

    try {
      await wso.boardService.flagBoardThread(thread.id);
      updateFlagged(true);
    } catch (error) {
      navigateTo("/error", { replace: true, state: { error } });
    }
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reply.trim() || !thread?.id) return;

    try {
      const response = await wso.boardService.createBoardReply(thread.id, {
        content: reply,
      });
      const created = response.data;
      if (!created) {
        showAlert(["Failed to post reply."]);
        return;
      }
      const failed: string[] = [];
      const images: BoardImage[] = [];
      for (const file of replyFiles) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const uploaded = await wso.boardService.uploadBoardPostImage(
            created.id ?? 0,
            file
          );
          if (uploaded.data) images.push(uploaded.data);
        } catch (error) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          failed.push(`${file.name}: ${(error as any)?.message ?? error}`);
        }
      }
      updatePosts((prev) => (prev || []).concat([{ ...created, images }]));
      updateReply("");
      updateReplyFiles([]);
      if (failed.length > 0) {
        showAlert([
          "Your reply was posted, but some photos failed:",
          ...failed,
        ]);
      }
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const e = error as any;
      if (e?.message) {
        showAlert([e.message]);
      } else if (e?.errors) {
        showAlert(e.errors);
      } else {
        showAlert(["Failed to post reply."]);
      }
    }
  };

  useEffect(() => {
    const loadThread = async () => {
      if (!params.bulletinID) return;

      try {
        const response = await wso.boardService.getBoardThread(
          Number(params.bulletinID)
        );
        updateThread(response.data);
        updatePosts(response.data?.posts || []);
      } catch (error) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((error as any).errorCode === 404)
          navigateTo("/404", { replace: true });
      }
    };

    loadThread();
  }, [params.bulletinID, wso, navigateTo]);

  const generateBulletinStarter = () => {
    if (thread?.userID && thread.user?.name) {
      return (
        <Link to={`/facebook/users/${thread.userID}`}>{thread.user.name}</Link>
      );
    }

    if (thread?.user?.name) return thread.user.name;
    if (thread?.exUserName) return thread.exUserName;

    return "WSO User";
  };

  const isOwner = Boolean(currUser && currUser.id === thread?.userID);
  const canModerate = Boolean(currUser && (isOwner || currUser.admin));
  const hasOP = Boolean(posts?.some((post) => post.isOP));
  const repliesEnabled = thread?.repliesEnabled !== false;

  const editDeleteButtons = () => {
    if (!currUser || !thread) return null;

    return (
      <div className="main-table-corner-actions">
        {isOwner && posts && !hasOP ? (
          <button
            type="button"
            className="board-text-btn"
            onClick={() => navigateTo("edit")}
          >
            Edit
          </button>
        ) : null}
        {canModerate && posts && !hasOP ? (
          <button
            type="button"
            className="board-text-btn"
            onClick={deleteHandler}
          >
            Delete thread
          </button>
        ) : null}
        {!isOwner && !flagged && posts && !hasOP ? (
          <button
            type="button"
            className="board-text-btn"
            onClick={flagHandler}
          >
            Flag
          </button>
        ) : null}
        {flagged ? <span className="small-font">Flagged</span> : null}
      </div>
    );
  };

  const renderPosts = () => {
    if (!posts) {
      return [...Array(3)].map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <DiscussionPostSkeleton key={index} />
      ));
    }

    if (posts.length > 0) {
      return posts.map((post) => (
        <DiscussionPost
          post={post}
          key={post.id}
          attachment={
            post.isOP && thread?.id ? (
              <>
                <BoardImages images={post.images ?? []} />
                {thread.book?.book ? (
                  <BoardBookCard
                    book={thread.book.book}
                    condition={thread.book.condition}
                    showLinks
                  />
                ) : null}
                {thread.poll ? (
                  <BoardPoll threadID={thread.id} poll={thread.poll} />
                ) : null}
              </>
            ) : post.images?.length ? (
              <BoardImages images={post.images} />
            ) : null
          }
          onDeleted={(deletedPost: BoardPost) => {
            const remaining = (posts || []).filter(
              (p) => p.id !== deletedPost.id
            );
            if (deletedPost.isOP || remaining.length === 0) {
              navigateTo(boardFeedPathForType(params.type || thread?.type));
              return;
            }
            updatePosts(remaining);
          }}
        />
      ));
    }

    if (thread?.body) {
      return (
        <CommentCard
          className="discussion-post"
          header={<h1>{generateBulletinStarter()}</h1>}
          body={
            <div className="markdown-content">
              <Markdown options={boardMarkdownOptions}>
                {thread.body ||
                  "There was an error displaying the content for this post."}
              </Markdown>
            </div>
          }
          meta={<span>{boardThreadDate(thread)}</span>}
        />
      );
    }

    return null;
  };

  const replyArea = () => {
    if (!currUser || !thread || !repliesEnabled) return null;

    return (
      <div className="reply">
        <form onSubmit={submitReply}>
          <strong>Reply</strong>
          <textarea
            id="post_content"
            value={reply}
            onChange={(event) => updateReply(event.target.value)}
          />
          {replyFiles.length > 0 ? (
            <BoardImagePicker
              existing={[]}
              files={replyFiles}
              onRemoveExisting={() => {}}
              onRemoveFile={(index) =>
                updateReplyFiles((prev) => prev.filter((_, i) => i !== index))
              }
            />
          ) : null}
          <div className="reply-actions">
            <Button type="submit" variant="submit">
              Submit
            </Button>
            <div className="board-tabs">
              <button
                type="button"
                className="board-tab"
                disabled={replyFiles.length >= MAX_BOARD_IMAGES}
                onClick={() => replyImageInput.current?.click()}
              >
                {replyFiles.length >= MAX_BOARD_IMAGES
                  ? "4 photos max"
                  : "+ Add photos"}
              </button>
            </div>
          </div>
          <input
            ref={replyImageInput}
            type="file"
            accept={BOARD_IMAGE_TYPES.join(",")}
            multiple
            className="board-file-input"
            onChange={(event) => {
              const { accepted, problems } = checkImageFiles(
                event.target.files,
                MAX_BOARD_IMAGES - replyFiles.length
              );
              if (accepted.length > 0) {
                updateReplyFiles((prev) => [...prev, ...accepted]);
              }
              if (problems.length > 0) showAlert(problems);
              event.target.value = "";
            }}
          />
        </form>
      </div>
    );
  };

  if (!thread)
    return (
      <section className="discussion-thread">
        <div className="thread-title-row">
          <h3 className="thread-title">
            <Line width="50%" />
          </h3>
        </div>
        <CommentCard
          className="discussion-post"
          header={<Line width="30%" />}
          body={<Paragraph numRows={5} />}
          meta={<Line width="25%" />}
        />
      </section>
    );

  return (
    <section className="discussion-thread">
      <div className="thread-title-row">
        <div>
          <span className="board-type">{boardThreadTypeSingular(thread)}</span>
          <h3 className="thread-title">{boardThreadTitle(thread)}</h3>
        </div>
        {editDeleteButtons()}
      </div>
      {renderPosts()}
      {replyArea()}
    </section>
  );
};

export default BulletinShow;
