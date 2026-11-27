import { colourHex } from "../lib/colours.ts";
import { ArtPanel } from "./ArtPanel.tsx";
import { SafeImage } from "./SafeImage.tsx";

// Shows a real photo when one exists, otherwise a designed colour panel. Never placeholder text.
// If the photo fails to load, the same colour panel takes its place.
export function PieceArt({ src, name, colour, size, alt }: { src?: string; name: string; colour: string; size?: string; alt?: string }) {
  const panel = <ArtPanel name={name} colour={colour} size={size} alt={alt} />;
  if (!src) return panel;
  return (
    <SafeImage
      src={src}
      alt={alt ?? `${name}, ${colour}`}
      className="art__img"
      // Colour painted over a broken photo before the swap happens.
      style={{ ["--panel" as string]: colourHex(colour) }}
      fallback={panel}
    />
  );
}
