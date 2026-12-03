import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícone do app instalado e das notificações. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1c1917",
          color: "#fafaf9",
          fontSize: 108,
          fontWeight: 700,
          borderRadius: 0,
        }}
      >
        C
      </div>
    ),
    size,
  );
}
