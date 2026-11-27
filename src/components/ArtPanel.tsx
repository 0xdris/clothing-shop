import { colourHex, inkOn } from "../lib/colours.ts";

// The designed colour panel shown when a piece has no photo, or its photo fails to load.
// With alt="" it is decorative (the name is shown next to it) and hidden from screen readers.
export function ArtPanel({ name, colour, size, alt }: { name: string; colour: string; size?: string; alt?: string }) {
  const hex = colourHex(colour);
  const label = alt ?? `${name}, ${colour}`;
  return (
    <div
      className="art"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      style={{ background: `linear-gradient(160deg, ${hex}, ${hex}cc 60%, #0000 100%)`, color: inkOn(hex) }}
    >
      <span className="art__name">{name}</span>
      <span className="art__meta">{colour}{size ? `, ${size}` : ""}</span>
    </div>
  );
}
