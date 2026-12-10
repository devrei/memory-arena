// The image set's answer key (assets/images/images.json): what each image
// shows. It is for people and for scoring the agent afterwards. NEVER send
// it, or image file names, to a vision model: the model must see pixels only.

export type ImageEntry = {
  id: string; // random, says nothing about the picture
  theme: "animal" | "food" | "object";
  group: string; // a look-alike pair shares a group, e.g. "animal-dog"
  label: string;
  description: string;
};

// retired: images from the first set that left the deck. Their files stay
// in assets/images/, so the key still says what they show.
export type AnswerKey = { note: string; retiredNote: string; images: ImageEntry[]; retired: ImageEntry[] };

/** Images by theme, in the key's order. */
export function byTheme(images: ImageEntry[]): Map<ImageEntry["theme"], ImageEntry[]> {
  const out = new Map<ImageEntry["theme"], ImageEntry[]>();
  for (const img of images) out.set(img.theme, [...(out.get(img.theme) ?? []), img]);
  return out;
}
