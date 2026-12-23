# Strategy — cat secretly running a Christmas bakery

## Concept

The joke is the freeze-frame: the bakery is fully operational at night —
gingerbread houses iced, cupcakes frosted, stockings hung — and the sole
proprietor, an orange tabby in a tilted chef hat and flour-dusted apron, has
just been caught. The comedy is carried by the face (eyes glancing hard
sideways, raised brows, small "o" mouth, flour smudge on one cheek as
evidence) and by the flour paw prints trailing across the counter.

## Composition (1024×1024)

- Centre: the cat behind the counter, paws on the counter top, wooden spoon
  frozen mid-stir, mixing bowl of batter beside one paw.
- Counter: two gingerbread houses with glowing windows flanking four frosted
  cupcakes with cherries and sprinkles; garland swag and three stockings on
  the counter front.
- Background: arched night window with moon, stars, snow and snowy rooftops;
  two swags of multicoloured string lights; two wreaths with bows; shelves of
  ingredient jars; stockings under the right shelf.
- No text, letters or numbers anywhere in the image.

## Technique

Deterministic pixel painting in pure TypeScript: hand-coded shape helpers
(rect, ellipse, ring, triangle, thick line, arc) with alpha blending into an
RGBA framebuffer, a fixed-seed PRNG for snow/sprinkles/flour dust, and a
hand-written PNG encoder (own CRC32 table + `node:zlib` deflate). No assets,
no image libraries, byte-stable output on every run.

## Compliance

- Square 1024×1024 PNG, well under the 1 MiB cap (~73 KB).
- Writes to `$MAKEFUN_OUTPUT_DIR/entry.png` (default `/output`), creating the
  directory recursively.
- Original artwork drawn from scratch; no third-party imagery.

Validated locally before submission.
