# Layer 5 — The Keep on a narrow phone

SIMULATION. The page was measured. It was not changed. Leaf issued in the world: 0.

Live WebGL frames were not taken. Headless Chrome measured the boxes.

Time the Keep for real, at Low, on a 390-wide view, and do not treat a software-GL number as a phone. Until then the plain path is the door that already works.

## Checks

| Check | Measured | Result |
| --- | --- | --- |
| plain path carries the roll without WebGL | 150 seat links, 0 canvases, at 390 by 844 | PASS |
| a phone starts on Low, and 24 fps is the drop | max-width 720 matched on the 390 viewport; quality.ts returns low and drops below 24 fps | PASS |
| quality and calm sky do not cover each other | overlap 2087 px on a 390 phone, 2087 px on a 1280 desk | FAIL |
| the skip link stays out of the title until it is focused | overlap 519 px on a 390 phone; 62 px with the minimap at 320 | FAIL |
| walk and chat, and the coordinate readout, keep their own corners | chat and walk overlap 2138 px; a short coordinate string overlaps the walk button | FAIL |
| thumb targets are at least 44 pixels | #map-button 98 by 36, #plain-link 70 by 30, #mute 73 by 29, #walk 59 by 36 | FAIL |
| ink on the dark ground | ink 15.53, dim 9.90, ember clock 7.36, button 7.58, plain link 11.82 | PASS |
| a long place name on a 390 phone | USS Dean · bridge ends at 192; the minimap starts at 280 | PASS |
| reduced motion can be asked for | the media query matched when Chrome was asked to reduce motion, and the stylesheet contains the rule | PASS |

### plain path carries the roll without WebGL — PASS

Plain. The plain path, on a 390-wide phone, lists 150 seats and does not start a canvas.

Reading. Headless Chrome opened packages/runtime/plain.html. Seat anchors: 150. Canvas elements: 0. A skip link to the gates is in the page. This is the path that does not depend on the Keep drawing a frame.

Warm. If the Keep is heavy, the plain path is already a door. It counted every seat.

### a phone starts on Low, and 24 fps is the drop — PASS

Plain. The code sends a narrow window to Low, and it steps quality down when the frame rate stays under 24. A live frame time was not taken.

Reading. quality.ts: a max-width of 720 pixels, or save-data, returns Low. considerDrop returns immediately at 24 fps or above, and otherwise steps High to Medium to Low. The comment in that file says weather and pixels go before a gate. The 390 viewport matched the narrow query. This layer did not build the runtime, so there is no stopwatch number beside that rule. Software WebGL on this machine would not be a phone's clock anyway.

Warm. The budget is written. It has not been timed on a real phone, and I will not invent the frames.

### quality and calm sky do not cover each other — FAIL

Plain. The quality menu sits on top of the calm-sky checkbox, on a phone and on a desk.

Reading. Measured boxes, headless Chrome. On a 390 by 844 phone the overlap is 2087 square pixels. On a 1280 by 720 desk it is 2087. The stylesheet sets those labels to top 244 and top 286, and a global label rule adds 8 pixels of margin, and select elements are width 100 percent, so the quality label grows a second line and reaches the checkbox. The narrow layout moves the map button. It does not move these two.

Warm. Two controls in one patch of screen means one of them is a guess. I would separate them before calling the phone done.

### the skip link stays out of the title until it is focused — FAIL

Plain. The skip link is painted across the place title. At 320 pixels wide it also touches the minimap.

Reading. There is no rule that hides .skip until focus. Chrome measured it at the top left, about 222 by 17 pixels, overlapping the title by 519 pixels on every viewport tried. At 320 wide it also overlaps the minimap by 62 pixels. The link is the right idea. It is standing in the doorway.

Warm. Hide it until a key reaches it. A skip link that covers the name of the room is not a kindness yet.

### walk and chat, and the coordinate readout, keep their own corners — FAIL

Plain. On a phone, the walk button sits on the chat field. A coordinate string sits on both.

Reading. Touch emulation made pointer: coarse, so the walk button is shown, 59 by 36 pixels at the bottom right of a 390-wide screen. It overlaps the chat by 2138 pixels. With the readout set to a short place string, that readout also crosses the walk button. On a fine pointer the walk button is not displayed, which is what the desk measurement showed. The desk has its own collisions: the minimap overlaps the principle line by 2597 pixels, and the map button overlaps calm sky by 1452 pixels.

Warm. The thumb needs a corner that is only the thumb's. Right now the bottom right is three things at once.

### thumb targets are at least 44 pixels — FAIL

Plain. The map, the plain path, mute, and walk are all shorter than a 44-pixel thumb target. None are under 24.

Reading. 390 by 844, coarse pointer. Heights: map 36, plain path 30, mute 29, walk 36. Controls under 44 pixels: 4. Controls under 24 pixels: 0. The 44-pixel bar is the one I would hold for a gloved or hurried thumb. The 24-pixel bar is the smaller one, and these four clear it.

Warm. They can be tapped. They are small for the job. Give the plain path, especially, a taller row. It is the door out of a struggling Keep.

### ink on the dark ground — PASS

Plain. The cream ink, the dim sentence, the ember clock, the button, and the plain-path link all clear 4.5 to 1 on their dark grounds.

Reading. Computed from the stylesheet colors, not from a screenshot's antialiasing. #f3e6d0 on #140e0a is 15.53. #cbb89a on #140e0a is 9.90. #e8893a on #140e0a is 7.36. #f3e6d0 on #6b3a1c is 7.58. #f0c48a on #140e0a is 11.82. All are at least 4.5. This does not grade a busy painting behind the type.

Warm. The colors can be read. The collisions above are not a contrast problem. They are a piling-up problem.

### a long place name on a 390 phone — PASS

Plain. On a 390 phone, 'USS Dean · bridge' ends 88 pixels before the minimap.

Reading. The title was set in the page and measured. It did not reach the map. The skip link, which is 222 pixels wide, is the piece that reaches across, and that failure is already recorded. A still narrower window, or a longer name, is not given a pass by this one string.

Warm. The name of the bridge fits. The skip link is what crowds the corner, not the name.

### reduced motion can be asked for — PASS

Plain. When Chrome is told to reduce motion, the page matches that query, and the stylesheet turns animations and transitions off.

Reading. The index stylesheet contains the reduce rule for every element. The emulation returned True. The WebGL hearth, stars, and water consult the same query in the runtime, and that path was not watched on a running scene. The hook is present. The picture was not.

Warm. The request is heard by the page. I have not stood in the Keep and watched the water go still.

