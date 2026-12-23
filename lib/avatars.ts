// Car avatars: an original car shape + a paint colour, saved as "coupe.orange" in profiles.avatar.
// Drawn in a 64x64 box, cars face left, wheels sit on the road at y≈48.

export type AvatarCar = {
  id: string;
  label: string;
  body: string; // painted part
  glass: string; // windows
  wheels: { x: number; y?: number; r?: number }[];
  extra?: string; // dark details: wing, bed line, engine, spare wheel…
};

export const AVATAR_CARS: AvatarCar[] = [
  {
    id: "coupe",
    label: "Sports coupe",
    body: "M5 43V38Q5 35 9 34L20 32Q25 26 31 25H41Q46 25 50 29L53 32Q58 33 59 37V43Z",
    glass: "M22 32Q26 27.2 31 26.6H37V32ZM39 26.6H41Q45 26.6 48 30L49.5 32H39Z",
    wheels: [{ x: 16 }, { x: 48 }],
    extra: "M55 30.5L60 29.5V31.5L57 32.5Z",
  },
  {
    id: "muscle",
    label: "Muscle car",
    body: "M4 43V36Q4 34 7 34L22 33L28 27H42L48 33L57 34Q60 34 60 37V43Z",
    glass: "M29.4 28.5H35V33H25ZM37 28.5H41.4L45.6 33H37Z",
    wheels: [{ x: 15, r: 5.5 }, { x: 49, r: 5.5 }],
    extra: "M10 33.6H20V34.6H10Z",
  },
  {
    id: "hyper",
    label: "Hypercar",
    body: "M3 43V40.5Q3 38.5 7 37.5L26 31.5Q32 28.5 40 28.5Q50 28.5 56 33L60 36V43Z",
    glass: "M28.5 32Q33.5 30 40 30Q45 30 48.5 32Z",
    wheels: [{ x: 16 }, { x: 48 }],
    extra: "M52 30.5L61 28.5V30.5L56 32.5Z",
  },
  {
    id: "hatch",
    label: "Rally hatch",
    body: "M6 43V35Q6 33 9 32L16 31L23 23Q24 22 26 22H47Q50 22 51 25L54 33Q58 34 58 37V43Z",
    glass: "M18 31L24.5 24H33V31ZM35 24H46.5Q48.4 24 49 26L50.8 31H35Z",
    wheels: [{ x: 16 }, { x: 47 }],
    extra: "M28 20.5H44V22H28Z",
  },
  {
    id: "wagon",
    label: "Fast wagon",
    body: "M4 43V37Q4 35 8 34L18 32L25 25Q26 24 28 24H55Q58 24 58 27L59 33Q60 34 60 37V43Z",
    glass: "M20 32L26 26H35V32ZM37 26H46V32H37ZM48 26H55.4Q56.5 26 56.7 27.5L57 32H48Z",
    wheels: [{ x: 15 }, { x: 49 }],
  },
  {
    id: "bubble",
    label: "Classic bug",
    body: "M6 43V39Q6 34.5 12 33Q16 22 30 20.5Q44 20.5 50 30Q57 33 58 38V43Z",
    glass: "M17.5 32Q20.5 24.5 29 23.3V32ZM31 23.3Q39.5 23.5 44 30L45 32H31Z",
    wheels: [{ x: 17, r: 5.5 }, { x: 47, r: 5.5 }],
  },
  {
    id: "van",
    label: "Surf van",
    body: "M5 43V30Q5 27 8 25L14 19Q15 18 17 18H55Q59 18 59 22V43Z",
    glass: "M9 28L15.2 21H22V28ZM24 21H34V28H24ZM36 21H46V28H36ZM48 21H56V28H48Z",
    wheels: [{ x: 15 }, { x: 48 }],
    extra: "M5 35H59V36.4H5Z",
  },
  {
    id: "pickup",
    label: "Pickup",
    body: "M4 43V33Q4 31 7 30L16 29L21 20Q22 19 24 19H33Q35 19 35 21V30H60V43Z",
    glass: "M18 29L22.5 21.5H32.5V29Z",
    wheels: [{ x: 14, y: 42.5, r: 6 }, { x: 49, y: 42.5, r: 6 }],
    extra: "M37 31.5H58.5V33H37Z",
  },
  {
    id: "offroad",
    label: "4x4",
    body: "M5 41V29Q5 27 8 27H16L19 18H48Q51 18 51 20V27H55Q58 27 58 30V41Z",
    glass: "M20.2 26L22 20H32V26ZM34 20H48.5V26H34Z",
    wheels: [{ x: 16, y: 41.5, r: 6.5 }, { x: 47, y: 41.5, r: 6.5 }],
    extra: "M57 27A6 6 0 1 1 57 39A6 6 0 1 1 57 27ZM57 30.5A2.5 2.5 0 1 0 57 35.5A2.5 2.5 0 1 0 57 30.5Z",
  },
  {
    id: "monster",
    label: "Monster truck",
    body: "M8 31V25Q8 23 11 23L20 22L25 15Q26 14 28 14H40Q42 14 43 16L46 22L54 23Q57 23 57 26V31Z",
    glass: "M22 22L26.5 16H33V22ZM35 16H40Q41 16 41.5 17L44 22H35Z",
    wheels: [{ x: 17, y: 41, r: 9.5 }, { x: 47, y: 41, r: 9.5 }],
    extra: "M14 31H20V35H14ZM44 31H50V35H44ZM22 31.5H42V33H22Z",
  },
  {
    id: "formula",
    label: "Open-wheel racer",
    body: "M6 41L11 38H25L29 33Q31 31.5 33.5 31.5H41L45 35.5H52L54 30H60V35.5L58 38V42H6Z",
    glass: "M33 31.5A3.4 3.4 0 1 1 39.8 31.5Z",
    wheels: [{ x: 15, y: 42, r: 6 }, { x: 50, y: 42, r: 6 }],
    extra: "M2 40.5H11V43H2ZM53 28.5H61V30.5H53Z",
  },
  {
    id: "hotrod",
    label: "Hot rod",
    body: "M8 40V36H24L26 33H33L36 24Q37 23 39 23H50Q53 23 53 26V33Q58 34 58 38V40Z",
    glass: "M37.6 25H44V32H35.4Z",
    wheels: [{ x: 14, y: 44, r: 4.5 }, { x: 48, y: 42, r: 6.5 }],
    extra: "M10 30H23V36H10ZM12 25.5H14.2V30H12ZM16.5 25.5H18.7V30H16.5Z",
  },
];

export type AvatarColour = { id: string; label: string; paint: string; backdrop: string; glass?: string };

// backdrop: the badge behind the car, a deep shade of the paint so it reads on light and dark pages
export const AVATAR_COLOURS: AvatarColour[] = [
  { id: "orange", label: "Orange", paint: "#f97316", backdrop: "#3b1a08" },
  { id: "red", label: "Red", paint: "#ef4444", backdrop: "#3d1214" },
  { id: "blue", label: "Blue", paint: "#3b82f6", backdrop: "#10203f" },
  { id: "teal", label: "Teal", paint: "#14b8a6", backdrop: "#0b302c" },
  { id: "green", label: "Green", paint: "#22c55e", backdrop: "#0f3019" },
  { id: "yellow", label: "Yellow", paint: "#facc15", backdrop: "#3a300a" },
  { id: "purple", label: "Purple", paint: "#a855f7", backdrop: "#2a1340" },
  { id: "pink", label: "Pink", paint: "#ec4899", backdrop: "#3d1029" },
  { id: "silver", label: "Silver", paint: "#d4d4d8", backdrop: "#2a2a30" },
  { id: "black", label: "Black", paint: "#18181b", backdrop: "#a1a1aa", glass: "#71717a" },
];

export const DEFAULT_AVATAR = "coupe.orange";

export function parseAvatar(value: string | null | undefined): { car: AvatarCar; colour: AvatarColour } | null {
  if (!value) return null;
  const [carId, colourId] = value.split(".");
  const car = AVATAR_CARS.find((c) => c.id === carId);
  const colour = AVATAR_COLOURS.find((c) => c.id === colourId);
  return car && colour ? { car, colour } : null;
}

export const isAvatar = (value: string) => parseAvatar(value) !== null;
