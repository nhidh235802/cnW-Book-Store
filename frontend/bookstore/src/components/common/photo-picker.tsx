"use client";

import { useRef, type ChangeEvent } from "react";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

interface PhotoPickerProps {
  label: string;
  photos: File[];
  max: number;
  /** Per photo; the upload bucket decides (support evidence 10 MB, reviews 5 MB). */
  maxMegabytes?: number;
  disabled?: boolean;
  onChange: (photos: File[]) => void;
  /** Why the last pick was refused, or undefined once a pick is accepted. */
  onError: (message: string | undefined) => void;
}

/** Choose a few images, listed by name with a Remove button. Nothing is uploaded here. */
export function PhotoPicker({
  label,
  photos,
  max,
  maxMegabytes = 10,
  disabled,
  onChange,
  onError,
}: PhotoPickerProps) {
  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    // Lets the same file be picked again after removing it.
    event.target.value = "";
    if (picked.some((file) => !TYPES.includes(file.type) || file.size > maxMegabytes * 1024 * 1024)) {
      return onError(`Ảnh phải ở định dạng JPEG, PNG hoặc WebP và không vượt quá ${maxMegabytes} MB mỗi ảnh.`);
    }
    if (photos.length + picked.length > max) return onError(`Bạn chỉ có thể đính kèm tối đa ${max} ảnh.`);
    onError(undefined);
    onChange([...photos, ...picked]);
  }

  return (
    <div>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <input
          type="file"
          accept={TYPES.join(",")}
          multiple
          disabled={disabled || photos.length >= max}
          onChange={addPhotos}
          className="w-full min-w-0 text-xs file:mr-3 file:border file:border-line file:bg-surface file:px-3 file:py-2 file:text-xs"
        />
      </label>
      {photos.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-muted">
          {photos.map((photo, index) => (
            <li key={`${photo.name}-${index}`} className="flex justify-between gap-3">
              <span className="truncate">{photo.name}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(photos.filter((_, i) => i !== index))}
                className="underline underline-offset-4"
              >
                Xóa
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Uploads photos one by one, remembering what already went up so a retry does not upload it twice. */
export function usePhotoUpload(upload: (file: File) => Promise<string>) {
  const uploaded = useRef(new Map<File, string>());
  return async (photos: File[]) => {
    const urls: string[] = [];
    for (const photo of photos) {
      const url = uploaded.current.get(photo) ?? (await upload(photo));
      uploaded.current.set(photo, url);
      urls.push(url);
    }
    return urls;
  };
}
