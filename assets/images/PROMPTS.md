# Memory game image prompts

50 unique images for a 100-card memory game (each image appears twice).
Save each one in this folder as `<ID>.png`, using the random IDs in the tables below
(for example `wbcw8.png`). The IDs say nothing about the picture on purpose:
a file name must never give the answer away. What each ID shows is recorded in
`images.json`, the answer key.

## What the deck is made of

Like a real memory game, most images are clearly different subjects: an
elephant, a pineapple, a guitar. A small part of the deck is harder on
purpose: **9 look-alike pairs** (golden retriever and labrador, orange and
mandarin…). Telling those apart is where vision models start to fail, so the
results can be split into "different subjects" and "look-alikes".

- **18 images are kept** from the first set: the 9 look-alike pairs below.
  They already exist. Do not make them again.
- **32 images are new.** Make these, and only these.

## Style prompt (paste first, every time)

> Studio photograph of a single subject, centred, filling about two thirds of the frame.
> Square image, 1024×1024. Plain soft light-grey background, soft even lighting, gentle shadow under the subject.
> Realistic, sharp, natural colours. One subject only.
> No text, letters, numbers, logos, brand names, watermarks, people or hands.
> Subject: [SUBJECT DESCRIPTION]

Tips:
- Attach the existing `n9s79.png` (the golden retriever) to every request
  with "Match the style, background and lighting of the attached image
  exactly", so the new images match the 18 kept ones.
- Show the whole subject: a giraffe's head and legs, a guitar end to end.
- Do not copy any real product, brand or famous designer piece; describe generic designs only.
- Reject an image with text or numbers, a second subject, a busy
  background, or one that a careful person could mistake for **any other
  image in the deck**, kept or new. Only the 9 pairs may look alike.

## New images to make (32)

### Animals (11)

| ID | Subject description |
|---|---|
| wbcw8 | African elephant standing, side view, large ears, short tusks |
| nefeu | Giraffe standing, side view, the whole animal from hooves to horns |
| j5xrx | Plains zebra standing, side view, bold black and white stripes |
| s8277 | Giant panda sitting, holding a short green bamboo stalk |
| 2wfs3 | Emperor penguin standing, facing forward, yellow-orange neck patches |
| g6bp8 | Barn owl perched on a short wooden post, white heart-shaped face |
| r8h8s | Pink flamingo standing on one leg |
| m9wab | Reddish-orange octopus, arms loosely curled |
| j2qb5 | Green sea turtle in a swimming pose, seen slightly from above |
| tmr3h | Bright green tree frog sitting, large red eyes |
| kvt3n | Hedgehog standing, brown and cream spines, small dark snout |

### Fruit, vegetables and food (11)

| ID | Subject description |
|---|---|
| pybnd | One ripe yellow banana (a single banana, not a bunch) |
| xcbqg | One whole pineapple with its green crown |
| 7e9sg | One head of broccoli |
| xr7xu | Two whole carrots with their green tops |
| ykuzn | One ear of yellow corn, the husk pulled back |
| zxqhb | One avocado cut in half, the stone in one half |
| u9n3d | Two brown cap mushrooms |
| 8sejg | One whole glossy purple eggplant |
| 4vf39 | One golden croissant |
| xky22 | One wedge of yellow cheese with round holes |
| zyfhv | One knotted soft pretzel with coarse salt |

### Everyday objects (10)

| ID | Subject description |
|---|---|
| 23jeq | Acoustic guitar in natural wood, lying at a slight angle |
| kw4vr | Open umbrella in plain teal, seen from the side, handle down |
| h27xs | Red twin-bell alarm clock with a plain face and no numbers |
| as6nv | Hourglass with a wooden frame and white sand |
| etvdr | One old-fashioned brass key |
| xcauq | Closed pair of scissors with orange handles |
| 286pj | Matte black over-ear headphones, no logos |
| 4dj2z | Artist's paintbrush with a wooden handle, blue paint on the bristles |
| gncrf | Green metal watering can with a long spout |
| qez8c | Diamond-shaped kite in red and yellow panels, short tail, no string |

## Kept from the first set (already made: do not regenerate)

These 9 pairs are the look-alikes. They are listed so you can check that no
new image resembles them.

| Pair | IDs | Subjects |
|---|---|---|
| Dogs | n9s79, 4jk26 | Golden retriever sitting; yellow labrador sitting |
| Big cats | 6zmk7, 5dt9d | Leopard lying down; jaguar lying down |
| Red birds | 2erec, 9hjp5 | Northern cardinal; scarlet tanager |
| Red fruit | ztkdq, ydq7k | Red apple; pomegranate |
| Citrus | jexbh, fsg5k | Orange; mandarin |
| Berries | jdjur, ctbbn | Raspberries; blackberries |
| White mugs | 94mqj, 2h8se | Thick diner mug; tall latte mug |
| Wooden chairs | yz4a4, n5ddq | Spindle-back chair; rocking chair |
| Desk lamps | tweu4, cmmh8 | Black articulated desk lamp; brass lamp with green glass shade |

The other 32 images of the first set stay in this folder but are no longer
in the deck. Do not delete, rename or change them.

## Record keeping

Add a new section at the end of `GENERATION.md` for this run: the tool and
model, the date (no location or timezone), the exact prompt used for each
new image, and which images were redone and why. Do not change the record of
the first run, and do not change any file other than `GENERATION.md` and the
32 new images.
