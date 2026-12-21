// Read the text off a photo of a card, on the device: the toy number on the back (like "HRW33" from
// "HRW33-4B10"), or the car's name, series and "3/10" on the front.
// Text recognition is Tesseract.js, loaded only when someone scans; the photo never leaves the phone.

const SIDE = 2000;

// Grey, high-contrast copy of the photo, about SIDE px on its long side (small photos are
// enlarged up to 2x: card text is tiny): easier to read
async function prepare(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(2, SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.filter = "grayscale(1) contrast(1.6)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

// Letters and digits that OCR mixes up, fixed by position: toy numbers are 3 letters then 2 digits
const AS_LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "6": "G", "8": "B" };
const AS_DIGIT: Record<string, string> = { O: "0", D: "0", Q: "0", I: "1", L: "1", T: "1", Z: "2", S: "5", G: "6", B: "8" };

// Possible toy numbers in recognised text, most likely first
export function toyNumbersIn(text: string): string[] {
  const scored = new Map<string, number>();
  for (const word of text.toUpperCase().split(/[^A-Z0-9-]+/)) {
    const [head, ...rest] = word.split("-");
    const hyphen = rest.length > 0 && head.length === 5;
    // Where a toy number can sit in a word, and how likely that is:
    //  "HRW33" / "HRW33-4B10" (best), "HRW334B10" (the dash got lost), or the start of a short word
    let base: number;
    if (head.length === 5) base = hyphen ? 7 : 4;
    else if (head.length === 9 && /^.{5}\d[A-Z0-9]\d{2}$/.test(head)) base = 5;
    else if (head.length > 5 && head.length <= 7) base = 1;
    else continue;
    const raw = head.slice(0, 5);
    const code =
      [...raw.slice(0, 3)].map((ch) => AS_LETTER[ch] ?? ch).join("") + [...raw.slice(3)].map((ch) => AS_DIGIT[ch] ?? ch).join("");
    if (!/^[A-Z]{3}\d{2}$/.test(code)) continue;
    // The start of a longer word only counts as read, not "fixed": "PERSONNALISÉ" is not PER50
    if (base === 1 && raw !== code) continue;
    const score = base + (raw === code ? 2 : 0);
    scored.set(code, Math.max(scored.get(code) ?? 0, score));
  }
  return [...scored].sort((a, b) => b[1] - a[1]).map(([code]) => code).slice(0, 4);
}

export async function readCard(file: File, onProgress?: (p: number) => void): Promise<{ text: string; codes: string[] }> {
  const [{ createWorker, PSM }, image] = await Promise.all([import("tesseract.js"), prepare(file)]);
  const worker = await createWorker("eng", undefined, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    // the text is small labels scattered over a busy card
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(image);
    return { text: data.text, codes: toyNumbersIn(data.text) };
  } finally {
    await worker.terminate();
  }
}

// Colour JPEG of the photo, at most 1568 px on its long side (what the card reader reads best), as base64.
// Small enough to send quickly from a phone.
export async function photoForUpload(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}
