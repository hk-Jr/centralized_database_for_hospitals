import React, { useState } from 'react';

/**
 * Renders a user's Google avatar with no-referrer policy, hidden loading state,
 * and automatic initial-badge fallback so broken/slow images never overlay alt text.
 */
export default function UserAvatar({
  src,
  name = '',
  email = '',
  imgClassName = 'fld-user-avatar',
  fallbackClassName = 'fld-user-fallback',
}) {
  const [loadedSrc, setLoadedSrc] = useState('');
  const [failedSrc, setFailedSrc] = useState('');
  const initial = (name || email || 'U').trim().charAt(0).toUpperCase();

  const canAttemptImage = Boolean(src && failedSrc !== src);
  const isImageReady = canAttemptImage && loadedSrc === src;

  return (
    <>
      {!isImageReady && (
        <span className={fallbackClassName} aria-hidden="true">
          {initial}
        </span>
      )}
      {canAttemptImage && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className={imgClassName}
          referrerPolicy="no-referrer"
          style={isImageReady ? undefined : { display: 'none' }}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 0) {
              setLoadedSrc(src);
            } else {
              setFailedSrc(src);
            }
          }}
          onError={() => setFailedSrc(src)}
        />
      )}
    </>
  );
}
