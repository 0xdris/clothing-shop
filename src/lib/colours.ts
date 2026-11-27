const HEX: Record<string, string> = {
  blue: "#2A2F8F", white: "#F2F3F6", black: "#1B1C22", sand: "#D9C7A7", olive: "#5B6240",
  cream: "#F1E8D3", navy: "#1D2445", indigo: "#3C4BA8", grey: "#8B8E96", charcoal: "#4A4C54",
  stone: "#CFC6B4", rust: "#A4502F",
};
export function colourHex(name: string): string { return HEX[name.toLowerCase()] ?? "#D8D2C6"; }
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#15161C" : "#FFFFFF";
}
