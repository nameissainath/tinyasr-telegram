import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1a1410",
          borderRadius: 16,
        }}
      >
        <div
          style={{
            width: 22,
            height: 34,
            border: "5px solid #ff6a3d",
            borderRadius: 14,
          }}
        />
      </div>
    ),
    size,
  );
}
