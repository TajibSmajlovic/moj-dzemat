import { useState } from "react";

import { Play, Plus, Trash2 } from "lucide-react";

import { useEarlyEdit } from "#app/components/forms/use-early-edit";
import { Button } from "#app/components/ui/button";
import { Input } from "#app/components/ui/input";
import {
  MAX_VIDEOS_PER_POST,
  parseYouTubeUrl,
  youtubeThumbnailUrl,
} from "#app/features/posts/post-video";

export function VideosSection({ videos }: { videos?: { url: string }[] }) {
  // Rows carry a stable key so removing one from the middle keeps the remaining
  // inputs attached to their own DOM nodes.
  const [rows, setRows] = useState<{ key: number; url: string }[]>(() =>
    (videos && videos.length > 0 ? videos.map((video) => video.url) : [""]).map((url, key) => ({
      key,
      url,
    })),
  );

  const updateUrl = (key: number, value: string) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, url: value } : row)));

  const removeUrl = (key: number) => setRows((current) => current.filter((row) => row.key !== key));

  const addUrl = () =>
    setRows((current) => [
      ...current,
      { key: Math.max(-1, ...current.map((row) => row.key)) + 1, url: "" },
    ]);

  const filledCount = rows.filter((row) => row.url.trim()).length;
  const canAddMore = rows.length < MAX_VIDEOS_PER_POST;

  return (
    <section aria-label="Video" className="border-border space-y-3 rounded-md border p-4">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display flex items-center gap-2 text-sm font-semibold">
          <Play className="text-destructive h-4 w-4" aria-hidden="true" />
          Video (YouTube)
        </h3>
        <span className="text-muted-foreground text-xs">
          {filledCount}/{MAX_VIDEOS_PER_POST} · nije obavezno
        </span>
      </header>

      <ul className="space-y-3">
        {rows.map(({ key, url }, index) => (
          <VideoRow
            key={key}
            url={url}
            index={index}
            onChange={(value) => updateUrl(key, value)}
            onRemove={() => removeUrl(key)}
          />
        ))}
      </ul>

      {canAddMore ? (
        <Button type="button" variant="outline" size="sm" onClick={addUrl} className="gap-2">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Dodaj video
        </Button>
      ) : (
        <p className="text-muted-foreground text-xs">
          Dosegli ste maksimum od {MAX_VIDEOS_PER_POST} videa.
        </p>
      )}

      <p className="text-muted-foreground text-xs">
        Podržani su YouTube linkovi, npr. https://www.youtube.com/watch?v=...
      </p>
    </section>
  );
}

function VideoRow({
  url,
  index,
  onChange,
  onRemove,
}: {
  url: string;
  index: number;
  onChange: (value: string) => void;
  onRemove: () => void;
}) {
  const inputRef = useEarlyEdit<HTMLInputElement>(url, onChange);
  const trimmed = url.trim();
  const parsed = trimmed ? parseYouTubeUrl(trimmed) : null;
  const invalid = Boolean(trimmed) && !parsed;
  const errorId = invalid ? `video-url-${index}-error` : undefined;

  return (
    <li className="space-y-2">
      <div className="flex items-start gap-2">
        <Input
          ref={inputRef}
          name="videoUrl"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={url}
          onChange={(event) => onChange(event.currentTarget.value)}
          aria-label={`YouTube link ${index + 1}`}
          aria-describedby={errorId}
          aria-invalid={invalid || undefined}
          placeholder="https://www.youtube.com/watch?v=..."
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ukloni video ${index + 1}`}
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {invalid ? (
        <p id={errorId} className="text-destructive text-xs">
          Unesite ispravan YouTube link.
        </p>
      ) : null}

      {parsed ? (
        <div className="bg-muted relative aspect-video w-full max-w-xs overflow-hidden rounded-xl">
          <img
            src={youtubeThumbnailUrl(parsed.videoId)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <span
            aria-hidden="true"
            className="bg-background/90 text-foreground absolute inset-0 m-auto inline-flex h-12 w-12 items-center justify-center rounded-full shadow-md"
          >
            <Play className="h-5 w-5 translate-x-0.5 fill-current" />
          </span>
        </div>
      ) : null}
    </li>
  );
}
