// Read a photo of a Hot Wheels card with Claude (server only): the car's name, series, numbers, year
// and colour on the front, or the toy number on the back. The catalog match happens in catalog.ts.
import Anthropic from "@anthropic-ai/sdk";

export type CardCar = {
  name: string;
  line: string | null;
  series: string | null;
  seriesNumber: string | null;
  collectorNumber: string | null;
  year: number | null;
  colour: string | null;
};
export type CardRead = { side: "front" | "back" | "unclear"; toyCode: string | null; cars: CardCar[] };

// The model can be switched in Vercel without a code change (e.g. claude-haiku-5-5 costs much less)
const MODEL = process.env.CARD_SCAN_MODEL || "claude-opus-5-5";

export const cardReaderReady = () => Boolean(process.env.ANTHROPIC_API_KEY);

const text = (description: string) => ({ type: ["string", "null"], description });

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["side", "toyCode", "cars"],
  properties: {
    side: { type: "string", enum: ["front", "back", "unclear"] },
    toyCode: text("Toy number from the back, 3 letters + 2 digits, e.g. HRW33 from 'HRW33-4B10'. null if not visible."),
    cars: {
      type: "array",
      description: "One entry per car in the package (several for a multipack). Empty if no Hot Wheels car is visible.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "line", "series", "seriesNumber", "collectorNumber", "year", "colour"],
        properties: {
          name: { type: "string", description: "Car name exactly as printed on the card, e.g. 'The Bat', '’67 Camaro'." },
          line: text("Product line if not the basic mainline, e.g. 'Car Culture', 'Boulevard', 'Fast & Furious', 'Silver Series', 'Color Shifters', 'Team Transport'."),
          series: text("Series or mini-collection name printed on the card, e.g. 'HW Dream Garage', 'Batman', 'Modern Classics'."),
          seriesNumber: text("Number within the series as printed, e.g. '3/10' or '18/20'."),
          collectorNumber: text("Mainline collector number as printed, e.g. '123/250'."),
          year: { type: ["integer", "null"], description: "Release year only if printed or certain from the card; otherwise null." },
          colour: text("Main body colour of the car in the blister, plain words, e.g. 'metalflake blue'."),
        },
      },
    },
  },
} as const;

const PROMPT = `This is a photo of a Hot Wheels die-cast car package, taken by a collector to find the exact release in a catalog.
Read what is printed on the card. On the front, the car's name is usually printed on the card near the blister; mainline cards show a collector number like "123/250" and a series name with a number like "3/10"; premium lines (Car Culture, Boulevard, Pop Culture, Fast & Furious, Silver Series and others) show the line and series names.
On the back, the toy number is the code by the hook or barcode, like "HRW33-4B10".
Copy names and numbers exactly as printed, fixing only obvious reflections. Use null for anything you can't read; never guess a number.`;

export async function readCardPhoto(base64Jpeg: string): Promise<CardRead> {
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64Jpeg } },
          { type: "text", text: PROMPT },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new Error("The card reader declined that photo.");
  const reply = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return clean(JSON.parse(reply));
}

// Keep only well-formed values from the reply
function clean(raw: unknown): CardRead {
  const r = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const code = str(r.toyCode, 20)?.toUpperCase().match(/[A-Z]{3}\d{2}/)?.[0] ?? null;
  const cars = (Array.isArray(r.cars) ? r.cars : []).slice(0, 10).flatMap((c: Record<string, unknown>) => {
    const name = str(c?.name);
    if (!name) return [];
    const year = typeof c.year === "number" && c.year >= 1968 && c.year <= 2100 ? c.year : null;
    return [{ name, line: str(c.line), series: str(c.series), seriesNumber: str(c.seriesNumber, 12), collectorNumber: str(c.collectorNumber, 12), year, colour: str(c.colour, 60) }];
  });
  const side = r.side === "front" || r.side === "back" ? r.side : "unclear";
  return { side, toyCode: code, cars };
}
