// Figures from the one recorded run of the Roboflow workflow over the whole
// deck, on 2026-12-10 (data/vision/2026-12-10T065311.json and the credit
// ledger, both kept out of the repo: the run file holds every embedding and
// is large). Real results, copied here so the site can show them.
import { imageId } from "./images.ts";

export const VISION_RUN = {
  recordedAt: "2026-12-10",
  images: 50,
  calls: 51, // one test call on a single image first, then all 50
  credits: "0.07", // as the ledger counts them: a deliberate overestimate
  medianSeconds: "0.5",
  captions: 46, // different captions for the 50 pictures
  embeddingSize: 512,
  // Two different pictures, one caption: the only four in the deck.
  shared: [
    { ids: [imageId("n9s79"), imageId("4jk26")], caption: "In this image we can see a dog sitting on the surface." },
    { ids: [imageId("6zmk7"), imageId("5dt9d")], caption: "In this image we can see a cheetah sitting on the surface." },
    { ids: [imageId("2erec"), imageId("9hjp5")], caption: "In this image we can see a bird on the branch." },
    { ids: [imageId("4vf39"), imageId("zyfhv")], caption: "In this image we can see a food item on the surface." },
  ],
} as const;
