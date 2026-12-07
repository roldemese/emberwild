# Layer 11 — Accessibility specs for Auto

SIMULATION. Specs only. `packages/runtime` was not edited. Main was not edited. Leaf issued in the world: 0.

These are for Auto to build later. They are not a proclamation, and they do not carry out the sixteen answers the Keeper is holding.

Measured on this branch in headless Chrome, 10 November 2026. Boxes are in `out/keep-layout.json`. Live WebGL frames were not taken.

## Spec A — Skip link

Plain. Hide the skip link until a key focuses it, and then show it above the title, not across the title.

Reading. The link is the first control, and that part is right. It has no rule that pulls it off the screen until focus. On a 390-wide phone it covered the place title by 519 square pixels. At 320 wide it also touched the minimap by 62 square pixels. The link text can stay "Skip to the plain path. No WebGL." On focus, place it at the top of the screen, full width, at least 44 pixels tall, in the cream ink on the dark ground. On blur, take it off the screen again. Do not let it share pixels with `#place-title` or `#minimap` at 320, 360, 390, or 1280.

Warm. A skip link that covers the name of the room is not a kindness yet. Hide it until someone asks.

## Spec B — Thumb targets of at least 44 pixels

Plain. Map, plain path, mute, and walk are each at least 44 pixels wide and 44 pixels tall on a coarse pointer.

Reading. On a 390 by 844 phone with a coarse pointer, the measured heights were: map 36, plain path 30, mute 29, walk 36. All four clear 24 pixels. None clear 44. The plain path is the door out of a struggling Keep, so it is the one that most needs the taller row. Keep the hit area on the control itself. Do not count padding that belongs to a neighbor. After the change, none of these four shares pixels with chat, with the coordinate readout, or with each other, at 320, 360, and 390 wide. A short coordinate string (`120, 4, 18`) currently crosses both the walk button and the chat field; move the readout off that corner.

Warm. The thumb needs a corner that is only the thumb's. Give the plain path a row a person can find without aiming.

## Spec C — Same screen, so Auto does not fix one pile and leave the next

Plain. Quality and calm sky do not share pixels, and on a desk the minimap does not cover the principle line.

Reading. Quality overlapped calm sky by 2,087 square pixels on both the 390 phone and the 1280 desk. The labels are absolutely placed, a global label margin adds 8 pixels, and the select is width 100 percent, so the quality control grows into the checkbox. On the desk the minimap overlapped the principle line by 2,597 square pixels, and the map button overlapped calm sky by 1,452. The narrow layout already hides the principle and moves the map button; it does not separate quality from calm sky. Separate them. The cream, dim, ember, button, and plain-link pairs already clear 4.5 to 1 (`15.53`, `9.90`, `7.36`, `7.58`, `11.82`). Do not lighten the ground to fix the collisions.

Warm. Two controls in one patch of screen means one of them is a guess. Move them. The colors can stay.
