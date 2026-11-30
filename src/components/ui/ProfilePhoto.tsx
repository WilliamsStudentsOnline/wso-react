import React, { useState } from "react";
import { Photo } from "./Skeleton";
import "../stylesheets/ProfilePhoto.css";

export type ProfilePhotoProps = {
  src: string | null | undefined;
  width?: string;
  height?: string;
};

const ProfilePhoto = ({
  src,
  width = "250px",
  height = "250px",
}: ProfilePhotoProps) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src === undefined) return <Photo width={width} height={height} />;

  if (src === null || src === "" || src === failedSrc) {
    return (
      <div className="profile-photo-fallback" style={{ width, height }}>
        <span className="material-icons" aria-hidden="true">
          person
        </span>
      </div>
    );
  }

  return <img src={src} alt="avatar" onError={() => setFailedSrc(src)} />;
};

export default ProfilePhoto;
