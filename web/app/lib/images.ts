// The image set's answer key (assets/images/images.json): what each image
// shows. It is for people and for scoring the agent afterwards. NEVER send
// it, or image file names, to a vision model: the model must see pixels only.

/**
 * One picture's name: a short random code such as "n9s79", also its file
 * name. It says nothing about the picture, on purpose. The brand exists
 * only for the type checker: plain text (a caption, a label) cannot be
 * used where an id is expected, so ids are made in few, visible places:
 * the answer key, replay files, and imageId() below.
 */
export type ImageId = string & { readonly brand: "ImageId" };

/** Marks a code written in the source as an image id, e.g. imageId("n9s79"). */
export const imageId = (code: string) => code as ImageId;

export type ImageEntry = {
  id: ImageId; // random, says nothing about the picture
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
