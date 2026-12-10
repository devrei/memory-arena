# Memory game image prompts

50 unique images for a 100-card memory game (each image appears twice).
Save each one in this folder as `<ID>.png`, using the random IDs in the tables below
(for example `n9s79.png`). The IDs say nothing about the picture on purpose:
a file name must never give the answer away. What each ID shows is recorded in
`images.json`, the answer key.

The images are grouped into look-alike sets on purpose: telling a golden
retriever from a labrador is where vision models start to fail, and that is
what the game measures. Make look-alikes in a group genuinely similar (same
angle, similar size and lighting) but still distinguishable to a careful person.

## Style prompt (paste first, every time)

> Studio photograph of a single subject, centred, filling about two thirds of the frame.
> Square image, 1024×1024. Plain soft light-grey background, soft even lighting, gentle shadow under the subject.
> Realistic, sharp, natural colours. One subject only.
> No text, letters, numbers, logos, brand names, watermarks, people or hands.
> Subject: [SUBJECT DESCRIPTION]

Tips:
- Make `n9s79` (the golden retriever) first. Once it looks right, attach it to every later request with "Match the style, background and lighting of the attached image exactly".
- Within a group, use the same viewpoint for every subject (for example all dogs sitting, facing slightly left).
- Do not copy any real product, brand or famous designer piece; describe generic designs only.
- Reject an image with text, a second subject, a busy background, or one that could be mistaken for another image in its group by a careful person.

## Images

### Animals (17)

| ID | Subject description |
|---|---|
| n9s79 | Golden retriever sitting, long wavy golden coat |
| 4jk26 | Yellow labrador retriever sitting, short smooth pale coat |
| 2pw35 | Red shiba inu sitting, curled tail, cream cheeks |
| qhwu4 | Red and white corgi sitting, short legs, large upright ears |
| ynbuu | Grey and white husky sitting, blue eyes |
| q7pjg | Grey and white malamute sitting, brown eyes, heavier build |
| cmzdx | Adult male lion lying down, full mane |
| bfc65 | Orange tiger lying down, black stripes |
| 6zmk7 | Leopard lying down, rosette spots, slender build |
| 5dt9d | Jaguar lying down, larger rosettes with inner spots, stocky build |
| ag4pz | Cheetah lying down, solid round spots, black tear lines |
| 49v33 | Snow leopard lying down, pale grey coat, thick tail |
| tkbtd | Blue jay perched on a short branch, crest raised |
| 5gf3d | Eastern bluebird perched on a short branch, rusty orange breast |
| 2erec | Male northern cardinal perched on a short branch, red crest |
| 9hjp5 | Male scarlet tanager perched on a short branch, red body, black wings |
| fbcyk | American robin perched on a short branch, orange breast, grey back |

### Fruit and vegetables (17)

| ID | Subject description |
|---|---|
| ztkdq | One whole shiny red apple with a short stem |
| 8heaa | Two red cherries joined at the stems |
| ydq7k | One whole pomegranate with a crown |
| u9cgu | One whole dark red plum |
| c45qn | A small bunch of red grapes |
| 948m8 | One triangular watermelon slice with seeds |
| jexbh | One whole orange |
| fsg5k | One whole mandarin, slightly flattened, loose skin |
| tj6fq | One whole lemon |
| pyu8d | One whole lime |
| espkb | One whole pink grapefruit, larger, slightly blushed skin |
| kxssa | Three small oval kumquats |
| xqgxw | Three strawberries with green tops |
| jdjur | A small pile of raspberries |
| ctbbn | A small pile of blackberries |
| nn95d | A small pile of blueberries |
| 9fpyq | A small pile of cranberries |

### Everyday objects (16)

| ID | Subject description |
|---|---|
| 94mqj | Plain thick white ceramic diner mug |
| s3npx | White speckled enamel camping mug with a dark rim |
| 5k3vu | Clear glass mug, empty |
| ndwnm | Handmade stoneware mug, uneven glaze in earthy brown |
| 2h8se | Tall white latte mug, narrow and straight-sided |
| yz4a4 | Wooden spindle-back chair, natural wood |
| ywtdb | Moulded plastic shell chair in white on thin wooden legs (generic design) |
| xgntr | Black mesh office chair on wheels |
| qnvzg | Grey metal folding chair |
| s3e3a | Upholstered armchair in mustard fabric |
| n5ddq | Wooden rocking chair |
| tweu4 | Black articulated desk lamp with a small round head |
| havq8 | Table lamp with a ceramic base and a white fabric drum shade |
| gfxa5 | Floor lamp with a tall curved arc and a metal dome shade |
| wxd7c | White round paper lantern pendant lamp |
| cmmh8 | Brass desk lamp with a green glass shade |

## Record keeping

Also write `GENERATION.md` in this folder: the tool and model, the date (no
location or timezone), the exact prompt used for each image, and which images
were redone and why. Do not change any other files.
