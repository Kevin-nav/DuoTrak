"use client";
/** Redrawing a photo makes it smaller and drops everything hidden in the file, including where it was taken. */
const load = (file: Blob) => new Promise<HTMLImageElement>((done, fail) => {
  const url = URL.createObjectURL(file), image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); done(image); };
  image.onerror = () => { URL.revokeObjectURL(url); fail(new Error("unreadable photo")); };
  image.src = url;
});
export async function redraw(file: Blob, frame?: { ratio: number; /** 0 to 1 across the spare space */ x: number; y: number }, longest = 1400): Promise<Blob> {
  const image = await load(file);
  const { naturalWidth: w, naturalHeight: h } = image;
  const cutW = frame ? Math.min(w, h * frame.ratio) : w, cutH = frame ? Math.min(h, w / frame.ratio) : h;
  const scale = Math.min(1, longest / Math.max(cutW, cutH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(cutW * scale); canvas.height = Math.round(cutH * scale);
  canvas.getContext("2d")!.drawImage(image, (w - cutW) * (frame?.x ?? 0), (h - cutH) * (frame?.y ?? 0), cutW, cutH, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("unreadable photo"))), "image/jpeg", 0.84));
}
