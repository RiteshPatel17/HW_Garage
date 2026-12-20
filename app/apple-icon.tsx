import { ImageResponse } from "next/og";
import { LOGO_PATH } from "@/components/ui";

// Home-screen icon for iPhone/iPad: the orange J-Hook card on the app's dark background
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b0b0c" }}>
        <svg width="96" height="125" viewBox="48 24 160 208">
          <path fill="#f97316" fillRule="evenodd" d={LOGO_PATH} />
        </svg>
      </div>
    ),
    size,
  );
}
