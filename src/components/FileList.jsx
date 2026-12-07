import { useEffect, useState } from "react";
import { Music, Trash2 } from "lucide-react";
import { getAudioBlob } from "../services/browserAudio.js";

function AudioPreview({ file }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!file.isLocalAudio) return;

    let active = true;
    let objectUrl;
    getAudioBlob(file.id)
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setUrl(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.id, file.isLocalAudio]);

  if (!url) {
    return <p className="audio-note">Audio preview unavailable.</p>;
  }

  return (
    <audio className="audio-player" aria-label={file.name} controls preload="metadata" src={url}>
      Your browser does not support the audio element.
    </audio>
  );
}

function FileList({ files, onDeleteFile }) {
  if (files.length === 0) {
    return <p className="empty-text">No audio files uploaded yet.</p>;
  }

  return (
    <div className="list">
      {files.map((file) => (
        <div className="list-item file-item" key={file.id}>
          <div className="list-icon">
            <Music size={18} />
          </div>

          <div className="file-content">
            <div className="file-header">
              <div>
                <h3>{file.name}</h3>
                <p>
                  {file.label} • {file.size} • {file.date}
                </p>
              </div>

              <button
                type="button"
                className="small-danger-button"
                onClick={() => onDeleteFile(file.id)}
                title="Delete audio file"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <AudioPreview file={file} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default FileList;
