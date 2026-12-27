// Redraw a photo smaller, in the browser. Phones hide details inside photo files (where and when it was
// taken, which phone): a redrawn photo has only the picture, so none of that is ever sent.
export async function drawPhoto(file: Blob, maxSide: number) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // JPEG has no see-through parts: they'd turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export async function cleanPhoto(file: Blob): Promise<Blob> {
  const canvas = await drawPhoto(file, 1600);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("no image"))), "image/jpeg", 0.85));
}
