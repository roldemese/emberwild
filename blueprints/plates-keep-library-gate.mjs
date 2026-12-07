/**
 * Architectural SVG geometry generators for Plates I–III:
 * - Plate I:   The Keep & Center Hearth
 * - Plate II:  The Library at Sarth
 * - Plate III: The Gate Tower & Door Porch
 *
 * Returns { structure, sightlines, civic } layer strings to be composed by svg-builder.mjs.
 */
import {
  compassRose,
  dimLine,
  esc,
  groundDatum,
  hearthGlyph,
  lanternGlyph,
  panelHeader,
  planStairs,
  planTree,
  round,
  scaleBar,
  sectionRect,
  sightline,
  structRect,
} from './svg-primitives.mjs'

// =============================================================================
// PLATE I — THE KEEP & CENTER HEARTH
// =============================================================================
export function buildKeepLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  // --- ZONE A: LONGITUDINAL CUTAWAY ELEVATION (y: 48..336) ---
  const gY = 308
  civic.push(panelHeader(54, 56, 'A', 'LONGITUDINAL CUTAWAY ELEVATION (LOOKING NORTH)', 'Keep House 60×20×30 c · U-Hall 16×10×6 m · Sanctuary 20×20×20 c on 36/28/24 c Ziggurat'))

  structure.push(groundDatum(64, 1126, gY, 'COURT GRADE ±0.00 m'))

  // 1. Keep House (60×20×30 cubits = 27.42 × 9.14 × 13.71 m) -> x: 118..356, y: 170..308 (H=138px ~ 13.71m)
  structure.push(structRect(118, 170, 238, 138, 'struct-fill'))
  structure.push(sectionRect(118, 170, 14, 138, 'stone')) // west masonry wall cut
  structure.push(sectionRect(342, 170, 14, 138, 'stone')) // east masonry wall cut
  structure.push(sectionRect(118, 298, 238, 10, 'stone')) // stone plinth floor
  // Interior timber floor mezzanine & rafters
  structure.push(sectionRect(132, 234, 210, 7, 'timber'))
  structure.push(sectionRect(108, 158, 258, 12, 'timber')) // overhanging dark-timber roof slab
  // Low gable roof outline + stone chimney
  structure.push('<polygon points="108,158 237,124 366,158" class="struct-roof"/>')
  structure.push(sectionRect(154, 120, 18, 38, 'stone')) // chimney stack
  // Upper windows & East main door
  structure.push('<rect x="172" y="190" width="22" height="28" class="window-pane"/>')
  structure.push('<rect x="282" y="190" width="22" height="28" class="window-pane"/>')
  structure.push('<rect x="224" y="186" width="26" height="32" class="window-pane"/>')
  structure.push('<rect x="338" y="264" width="16" height="34" class="door-opening"/>')
  // Interior hearth flue & table sketch
  structure.push('<line x1="163" y1="158" x2="163" y2="298" class="struct-dashed"/>')
  structure.push('<rect x="200" y="280" width="74" height="6" class="struct-line"/>')
  structure.push('<line x1="208" y1="286" x2="208" y2="298" class="struct-thin"/>')
  structure.push('<line x1="266" y1="286" x2="266" y2="298" class="struct-thin"/>')

  // East Porch (20×10 cubits = 9.14 × 4.57 m), 4 posts, 2.5 m clear -> x: 356..408
  structure.push(sectionRect(356, 268, 52, 6, 'timber')) // porch roof beam
  structure.push(sectionRect(356, 300, 52, 8, 'timber')) // porch deck
  structure.push('<line x1="366" y1="274" x2="366" y2="300" class="struct-heavy"/>')
  structure.push('<line x1="400" y1="274" x2="400" y2="300" class="struct-heavy"/>')
  structure.push('<rect x="372" y="290" width="22" height="5" class="struct-thin"/>') // porch bench

  // 2. U-Shaped Great Hall Cutaway (16×10×6 m) -> x: 472..648, y: 244..308
  structure.push(structRect(472, 244, 176, 64, 'struct-fill-soft'))
  structure.push(sectionRect(472, 244, 10, 64, 'stone')) // west wall
  structure.push(sectionRect(638, 244, 10, 64, 'stone')) // east wall
  structure.push(sectionRect(472, 238, 176, 7, 'timber')) // hall ceiling & beam-c
  // Timber beams a & b in cross section
  structure.push(sectionRect(516, 245, 7, 7, 'timber'))
  structure.push(sectionRect(597, 245, 7, 7, 'timber'))
  // Chronicle wall framed stone tablets on north backdrop
  structure.push('<rect x="518" y="258" width="84" height="24" class="struct-light"/>')
  for (let i = 0; i < 6; i++) {
    structure.push(`<line x1="${524 + i * 13}" y1="262" x2="${524 + i * 13}" y2="278" class="struct-thin"/>`)
  }
  // Great Hall long table & chandelier + foreground hearth
  structure.push('<line x1="560" y1="245" x2="560" y2="262" class="struct-thin"/>')
  structure.push(lanternGlyph(544, 264, 3.2, false))
  structure.push(lanternGlyph(576, 264, 3.2, false))
  structure.push(hearthGlyph(560, 297, 8))

  // 3. Stepped Ziggurat Plinth (36 / 28 / 24 cubits) & Open 20×20×20 Sanctuary Cube -> centered x = 848
  structure.push(sectionRect(740, 296, 216, 12, 'earth')) // 36 c moss/stone plinth 0
  structure.push(sectionRect(764, 284, 168, 12, 'stone')) // 28 c stone plinth 1
  structure.push(sectionRect(776, 273, 144, 11, 'stone')) // 24 c stone plinth 2
  // 20×20×20 cubit Sanctuary Cube (9.14 m = 94 px high: y = 179..273, width 112 px: x = 792..904)
  structure.push(sectionRect(792, 179, 10, 94, 'stone')) // west pillar
  structure.push(sectionRect(894, 179, 10, 94, 'stone')) // east pillar
  structure.push(sectionRect(792, 179, 112, 9, 'stone')) // top entablature lintel
  structure.push('<line x1="802" y1="188" x2="802" y2="273" class="struct-dashed"/>') // far pillar
  structure.push('<line x1="894" y1="188" x2="894" y2="273" class="struct-dashed"/>')
  // Sanctuary interior nave brass ring & suspended ember lamp
  structure.push('<ellipse cx="848" cy="270" rx="28" ry="3.5" class="accent-stroke"/>')
  structure.push(lanternGlyph(848, 240, 4.5, true))

  // Elevation dimensions (Civic layer)
  civic.push(dimLine(118, 308, 356, 308, '60 CUBITS (27.42 m)', { offset: 20 }))
  civic.push(dimLine(118, 170, 118, 308, '30 c (13.71 m)', { offset: -22 }))
  civic.push(dimLine(356, 268, 408, 268, '10 c', { offset: -16 }))
  civic.push(dimLine(472, 238, 648, 238, 'GREAT HALL 16.0 m', { offset: -18 }))
  civic.push(dimLine(740, 308, 956, 308, '36 c BASE (16.45 m)', { offset: 20 }))
  civic.push(dimLine(792, 179, 904, 179, '20 c (9.14 m)', { offset: -16 }))
  civic.push(dimLine(956, 179, 956, 308, '20 c + 3 m PLINTH', { offset: 22 }))
  civic.push('<text x="237" y="102" class="anno-sub" text-anchor="middle">CROWN +30 c · MANNER 6 ROOF LOAN</text>')
  civic.push('<text x="560" y="290" class="anno-micro" text-anchor="middle">CHRONICLE WALL</text>')
  civic.push('<text x="848" y="136" class="anno-sub" text-anchor="middle">SANCTUARY CUBE · 1 KINGS 6:20</text>')

  // Wide-base comparison panel on far right of Zone A
  civic.push([
    '<g transform="translate(1010 112)">',
    '<rect x="0" y="0" width="136" height="176" class="note-card"/>',
    '<text x="10" y="18" class="note-card-k">WIDE-BASE RULE</text>',
    '<text x="10" y="34" class="note-card-v">base >= height / 3</text>',
    '<line x1="10" y1="44" x2="126" y2="44" class="tb-rule"/>',
    '<text x="10" y="62" class="note-card-row">Keep House: 30 c H</text>',
    '<text x="10" y="76" class="note-card-row">  Min 10 c · Built 20×60 c</text>',
    '<text x="10" y="96" class="note-card-row">Sanctuary: 20 c + plinth</text>',
    '<text x="10" y="110" class="note-card-row">  Built 36 c terrace base</text>',
    '<text x="10" y="130" class="note-card-row">Community Ceiling:</text>',
    '<text x="10" y="144" class="note-card-row">  All halls &lt; 30 c Keep</text>',
    '<text x="10" y="164" class="note-card-k">GENESIS 11:1-9 · PASS</text>',
    '</g>',
  ].join(''))

  // Sightlines in Zone A (Elevation)
  sightlines.push('<line x1="110" y1="170" x2="970" y2="170" class="sight-ray sight-secondary"/>')
  sightlines.push('<text x="560" y="164" class="sight-label" text-anchor="middle">KEEP HEIGHT CEILING (+30 CUBITS / 13.71 m)</text>')
  // 1:3 Wide-base structural stability cone on Sanctuary
  sightlines.push('<polygon points="848,179 740,308 956,308" class="sight-cone"/>')
  sightlines.push('<line x1="848" y1="168" x2="848" y2="320" class="sight-axis"/>')
  sightlines.push(sightline(376, 286, 548, 296, 'PORCH -> HEARTH AXIS', { dy: -8 }))

  // --- DIVIDER ---
  structure.push('<line x1="48" y1="350" x2="1152" y2="350" class="zone-divider"/>')

  // --- ZONE B: FLOORPLAN CUTAWAY (y: 368..716) ---
  civic.push(panelHeader(54, 372, 'B', 'HEARTH PLAZA & KEEP FLOORPLAN CUTAWAY', 'Public Hearth Court · 7-Seat Council Ring · Closed Private Wing Boundary (Custom 3)'))

  // Outer public court boundary circle arc
  structure.push('<circle cx="560" cy="552" r="158" class="court-ring"/>')

  // Sanctuary Footprint (North, centered x = 560, y = 414)
  structure.push(structRect(512, 376, 96, 76, 'struct-fill-soft')) // 36 c plinth outer
  structure.push(structRect(524, 386, 72, 56, 'struct-light')) // 28 c plinth
  structure.push(structRect(533, 393, 54, 42, 'struct-fill')) // 20 c sanctuary deck
  for (const [px, py] of [[535, 395], [579, 395], [535, 427], [579, 427]]) {
    structure.push(sectionRect(px, py, 6, 6, 'stone'))
  }
  structure.push('<circle cx="560" cy="414" r="11" class="accent-stroke"/>')

  // U-Shaped Great Hall Plan (x: 492..628, y: 462..516, open south)
  structure.push(structRect(492, 462, 136, 54, 'struct-fill-soft'))
  structure.push(sectionRect(492, 462, 136, 7, 'stone')) // north wall
  structure.push(sectionRect(492, 462, 7, 54, 'stone')) // west wall
  structure.push(sectionRect(621, 462, 7, 22, 'stone')) // east-a
  structure.push(sectionRect(621, 494, 7, 22, 'stone')) // east-b (window gap between)
  structure.push('<line x1="624.5" y1="484" x2="624.5" y2="494" class="window-line"/>')
  structure.push('<rect x="526" y="484" width="68" height="16" class="struct-light"/>') // great hall table
  structure.push('<line x1="518" y1="471" x2="602" y2="471" class="accent-stroke"/>') // Chronicle wall face

  // Center Hearth & 7-Seat Hearth Council Ring (centered 560, 552)
  structure.push('<circle cx="560" cy="552" r="38" class="struct-dashed"/>')
  structure.push(hearthGlyph(560, 552, 11))
  const councilLabels = ['KEEPER', 'ARUTHA', 'MARTIN', 'NESSIE', 'JIMMY', 'ROLDEMESE', 'GAMINA']
  councilLabels.forEach((seat, i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 7
    const sx = round(560 + Math.cos(a) * 38)
    const sy = round(552 + Math.sin(a) * 38)
    structure.push(`<circle cx="${sx}" cy="${sy}" r="4.2" class="seat-dot"/>`)
    const lx = round(560 + Math.cos(a) * 53)
    const ly = round(552 + Math.sin(a) * 51)
    civic.push(`<text x="${lx}" y="${ly}" class="anno-micro" text-anchor="middle" dominant-baseline="central">${seat}</text>`)
  })

  // Keep House Plan (West of court, x: 132..354, y: 468..552) + East Porch (354..394)
  structure.push(structRect(132, 468, 222, 84, 'struct-fill'))
  structure.push(sectionRect(132, 468, 222, 8, 'stone'))
  structure.push(sectionRect(132, 544, 222, 8, 'stone'))
  structure.push(sectionRect(132, 468, 8, 84, 'stone'))
  structure.push(sectionRect(346, 468, 8, 28, 'stone'))
  structure.push(sectionRect(346, 524, 8, 28, 'stone'))
  // Porch deck + 4 corner posts
  structure.push(structRect(354, 468, 40, 84, 'struct-light'))
  for (const [px, py] of [[358, 472], [388, 472], [358, 544], [388, 544]]) {
    structure.push(sectionRect(px, py, 4, 4, 'timber'))
  }

  // Private Study Wing (SW, exterior closed boundary ONLY per Custom 3) -> x: 184..304, y: 582..648
  structure.push('<rect x="184" y="582" width="120" height="66" fill="url(#hatch-private)" class="private-zone"/>')
  structure.push(sectionRect(184, 582, 120, 6, 'stone'))
  structure.push(sectionRect(184, 642, 120, 6, 'stone'))
  structure.push(sectionRect(184, 582, 6, 66, 'stone'))
  structure.push(sectionRect(298, 582, 6, 22, 'stone'))
  structure.push(sectionRect(298, 626, 6, 22, 'stone'))
  structure.push(lanternGlyph(202, 624, 4.5, true)) // Arutha's always-lit study lamp

  // Court Civic Stones, Public Map Table, Federal Oak, Hero Trees & Portals
  structure.push(structRect(452, 610, 26, 14, 'struct-light')) // Customs stone
  structure.push(structRect(682, 558, 24, 14, 'struct-light')) // Truthstone
  structure.push(structRect(666, 608, 42, 22, 'struct-fill')) // Public Map table
  structure.push(lanternGlyph(666, 602, 3.8, false))
  structure.push(planTree(762, 594, 18)) // Federal Oak
  structure.push(planTree(416, 444, 11))
  structure.push(planTree(708, 444, 11))
  structure.push(planTree(418, 662, 12))

  // Plan Labels & Dimensions (Civic layer)
  civic.push('<text x="243" y="504" class="anno-room" text-anchor="middle">KEEP HOUSE</text>')
  civic.push('<text x="243" y="519" class="anno-micro" text-anchor="middle">60 × 20 CUBITS</text>')
  civic.push('<text x="374" y="512" class="anno-micro" text-anchor="middle" transform="rotate(-90 374 512)">PORCH 20×10 c</text>')
  civic.push('<text x="244" y="608" class="anno-micro" text-anchor="middle">PRIVATE WING (CUSTOM 3)</text>')
  civic.push('<text x="244" y="622" class="anno-micro" text-anchor="middle">INTERIOR SEALED · LAMP LIT</text>')
  civic.push('<text x="560" y="370" class="anno-micro" text-anchor="middle">SANCTUARY (z = -20 m)</text>')
  civic.push('<text x="560" y="458" class="anno-micro" text-anchor="middle">GREAT HALL</text>')
  civic.push('<text x="465" y="636" class="anno-micro" text-anchor="middle">CUSTOMS STONE</text>')
  civic.push('<text x="694" y="550" class="anno-micro" text-anchor="middle">TRUTHSTONE</text>')
  civic.push('<text x="687" y="642" class="anno-micro" text-anchor="middle">PUBLIC MAP TABLE</text>')
  civic.push('<text x="762" y="624" class="anno-micro" text-anchor="middle">FEDERAL OAK</text>')
  civic.push('<text x="560" y="704" class="anno-micro" text-anchor="middle">SOUTH COURT ENTRY (0, 0, +14 m)</text>')
  civic.push(dimLine(132, 468, 354, 468, '27.42 m (60 c)', { offset: -16 }))
  civic.push(compassRose(965, 456, 26))
  civic.push(scaleBar(880, 540, 180, '40 CUBITS', '18.28 m'))

  // Plan Sightlines
  sightlines.push(sightline(560, 692, 560, 418, 'CEREMONIAL N–S AXIS', { t: 0.72, dx: 92, dy: 0 }))
  sightlines.push(sightline(394, 510, 544, 550, '', { secondary: true }))
  sightlines.push(sightline(576, 562, 666, 614, '7-BLAZE PATH', { t: 0.55, dy: 14 }))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}

// =============================================================================
// PLATE II — THE LIBRARY AT SARTH
// =============================================================================
export function buildLibraryLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  // --- ZONE A: TRANSVERSE SECTION CUTAWAY (LOOKING NORTH) ---
  const gY = 310
  civic.push(panelHeader(54, 56, 'A', 'TRANSVERSE SECTION CUTAWAY (LOOKING NORTH)', '14.0 m Clear Span · 4.80 m Walls · Twin Open-Record Stacks · Central Ridge Beam (+4.35 m)'))
  structure.push(groundDatum(80, 864, gY, 'TIMBER FLOOR ±0.00 m'))

  // Interior reading room envelope: x: 244..776 (width 532px -> 38px/m), height 4.8m = 182px (y: 128..310)
  structure.push(structRect(244, 128, 532, 182, 'struct-fill-soft'))
  structure.push(sectionRect(228, 128, 16, 182, 'timber')) // west timber wall
  structure.push(sectionRect(776, 128, 16, 182, 'timber')) // east timber wall
  structure.push(sectionRect(220, 114, 580, 14, 'timber')) // dark timber roof slab (+4.7 m)
  structure.push(sectionRect(500, 128, 20, 16, 'timber')) // central ridge beam (y = +4.35 m)

  // North Reading Window on back plaster wall (2.2 × 1.4 m -> 84 × 54 px, centered x = 510, y = 178..232)
  structure.push('<rect x="468" y="178" width="84" height="54" class="window-pane"/>')
  structure.push('<line x1="510" y1="178" x2="510" y2="232" class="struct-thin"/>')
  structure.push('<line x1="468" y1="205" x2="552" y2="205" class="struct-thin"/>')
  structure.push(lanternGlyph(510, 224, 4.5, true)) // always-lit window cage lamp

  // West & East Open-Record Book Stacks (3.2 m tall = 122 px: y = 188..310)
  for (const sx of [246, 738]) {
    structure.push(structRect(sx, 188, 36, 122, 'struct-fill'))
    for (let row = 0; row < 6; row++) {
      const sy = 206 + row * 18
      structure.push(`<line x1="${sx}" y1="${sy}" x2="${sx + 36}" y2="${sy}" class="struct-thin"/>`)
      // Little book spine vertical hatches
      for (let b = 4; b < 32; b += 6) {
        structure.push(`<line x1="${sx + b}" y1="${sy - 13}" x2="${sx + b}" y2="${sy - 1}" class="struct-micro"/>`)
      }
    }
  }
  // Rolling timber library ladder against West Stack
  structure.push('<line x1="286" y1="188" x2="306" y2="310" class="struct-heavy"/>')
  structure.push('<line x1="294" y1="188" x2="314" y2="310" class="struct-heavy"/>')
  for (let r = 0; r < 7; r++) {
    const ry = 204 + r * 16
    const rx = 288 + r * 2.5
    structure.push(`<line x1="${round(rx)}" y1="${ry}" x2="${round(rx + 8)}" y2="${ry}" class="struct-thin"/>`)
  }

  // Twin hanging green-glass library lanterns (x = ±3 m -> 510 ± 114 = 396 & 624, y = 188)
  for (const lx of [396, 624]) {
    structure.push(`<line x1="${lx}" y1="128" x2="${lx}" y2="178" class="struct-thin"/>`)
    structure.push(`<path d="M${lx - 12},184 Q${lx},172 ${lx + 12},184 Z" class="struct-line"/>`)
    structure.push(lanternGlyph(lx, 188, 5, false))
  }

  // Central Lectern & foreground reading table
  structure.push('<polygon points="496,266 524,266 520,276 500,276" class="struct-fill"/>')
  structure.push('<rect x="506" y="276" width="8" height="34" class="struct-fill"/>')
  structure.push('<rect x="456" y="284" width="108" height="6" class="struct-fill"/>')
  structure.push('<line x1="466" y1="290" x2="466" y2="310" class="struct-heavy"/>')
  structure.push('<line x1="554" y1="290" x2="554" y2="310" class="struct-heavy"/>')

  // Right-hand Catalog of the 12 Public Spines + Sealed-Shelf Exclusion Box
  const spines = [
    '01. Customs & Manners (2026-11-05)',
    '02. Estates Overview (8 Held / 142 Cap)',
    '03. Estates Charter v8 (Sealed Decree)',
    '04. Estates Charter v7 (History)',
    '05. Expansion Lot (Parked)',
    '06. Estate Law (Design Only)',
    '07. Lagoon Fleet Record (Comms Only)',
    '08. Public Gallery (18 Works · Gamina)',
    '09. Orchard Room (Proposed)',
    '10. Chronicle (Never Recarved)',
    '11. Guiding Principle',
    '12. Leaf Mint (Idle · Pinned at 0)',
  ]
  civic.push([
    '<g transform="translate(888 94)">',
    '<rect x="0" y="0" width="260" height="222" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">OPEN-RECORD SPINES (12 · READ-ONLY)</text>',
    '<line x1="12" y1="26" x2="248" y2="26" class="tb-rule"/>',
    ...spines.map((line, i) => `<text x="12" y="${41 + i * 12.2}" class="note-card-row">${esc(line)}</text>`),
    '<rect x="10" y="188" width="240" height="26" class="private-zone"/>',
    '<text x="130" y="204" class="note-card-k" text-anchor="middle">SEALED SHELVES: EXCLUDED (ART. 2.8)</text>',
    '</g>',
  ].join(''))

  // Section Dimensions
  civic.push(dimLine(244, 114, 776, 114, '14.00 m CLEAR READING HALL', { offset: -20 }))
  civic.push(dimLine(228, 128, 228, 310, '4.80 m WALL', { offset: -24 }))
  civic.push(dimLine(792, 188, 792, 310, '3.20 m STACKS', { offset: 22 }))
  civic.push('<text x="510" y="164" class="anno-micro" text-anchor="middle">LIBRARY AT SARTH · READ ONLY</text>')

  // Sightlines in Zone A (daylight + hanging lantern pools)
  sightlines.push('<polygon points="468,232 552,232 612,310 408,310" class="sight-cone"/>')
  sightlines.push('<polygon points="396,192 340,310 452,310" class="sight-cone"/>')
  sightlines.push('<polygon points="624,192 568,310 680,310" class="sight-cone"/>')
  sightlines.push(sightline(284, 248, 736, 248, 'CROSS-STACK ARCHIVE SIGHTLINE', { t: 0.5, dy: -6, secondary: true }))

  // --- DIVIDER ---
  structure.push('<line x1="48" y1="350" x2="1152" y2="350" class="zone-divider"/>')

  // --- ZONE B: FLOORPLAN CUTAWAY (14 × 16 m) ---
  civic.push(panelHeader(54, 372, 'B', 'READING ROOM FLOORPLAN (14.0 × 16.0 m)', 'West & East 8 m Stacks · Central Lectern & Guestbook · South Portals to Clock Library & Counting House'))

  // Main plan centered at x = 560, y = 542 -> 364..756 (392px = 14m -> 28px/m), depth 16m = 256px (y: 414..670 -> 16px/m compressed slightly cleanly? No, let's keep true aspect 14:16! 16m = 256px -> 16px/m -> 14m = 224px! Let's use 16px/m? Wait: 224×256 centered at 560,542 -> x: 448..672! Let's check callout positions:
  // Callout #4 Lectern: (560, 505), #5 Clock Library portal: (360, 638), #6 Counting House portal: (755, 638)
  // Let's make width = 360px (x: 380..740), depth = 252px (y: 416..668) — crisp spacious architectural plan!
  structure.push(structRect(380, 416, 360, 252, 'struct-fill-soft'))
  structure.push(sectionRect(380, 416, 136, 9, 'stone')) // north plaster-masonry west of window
  structure.push(sectionRect(604, 416, 136, 9, 'stone')) // north wall east of window
  structure.push('<line x1="516" y1="420.5" x2="604" y2="420.5" class="window-line"/>') // 2.2 m north window
  structure.push(sectionRect(380, 416, 9, 252, 'timber')) // west timber wall
  structure.push(sectionRect(731, 416, 9, 252, 'timber')) // east timber wall
  // South threshold open wall segments around portals
  structure.push(sectionRect(380, 659, 44, 9, 'timber'))
  structure.push(sectionRect(696, 659, 44, 9, 'timber'))

  // West & East 8.0 m Shelf Bays (y: 452..588)
  structure.push(sectionRect(393, 452, 16, 136, 'timber'))
  structure.push(sectionRect(711, 452, 16, 136, 'timber'))
  structure.push('<rect x="412" y="542" width="12" height="22" class="struct-light"/>') // ladder footprint

  // Central Ridge Beam dashed overhead
  structure.push('<line x1="560" y1="425" x2="560" y2="659" class="struct-dashed"/>')

  // Window lamp, Lectern, Rug, Reading Table, Bench, Guestbook
  structure.push(lanternGlyph(560, 442, 4.5, true))
  structure.push(structRect(544, 492, 32, 24, 'struct-fill')) // lectern
  structure.push(structRect(504, 534, 112, 68, 'struct-light')) // cloth rug
  structure.push(structRect(516, 550, 88, 28, 'struct-fill')) // reading table
  structure.push(structRect(522, 584, 76, 12, 'struct-fill')) // bench
  structure.push(structRect(644, 552, 24, 18, 'struct-fill')) // guestbook stand
  structure.push(lanternGlyph(482, 504, 4.2, false)) // green lantern W overhead
  structure.push(lanternGlyph(638, 504, 4.2, false)) // green lantern E overhead

  // South portals: Public Map Table, Clock Library (-4.2, 5.2), Leaf Counting House (+4.2, 5.2), Hearth return
  structure.push(structRect(466, 616, 36, 20, 'struct-fill')) // Public map table
  structure.push('<path d="M402,659 A26,26 0 0,1 454,659" class="portal-arch"/>') // Clock Library portal
  structure.push('<path d="M666,659 A26,26 0 0,1 718,659" class="portal-arch"/>') // Counting House portal
  structure.push('<path d="M534,668 A26,26 0 0,1 586,668" class="portal-arch"/>') // Hearth return

  // Left side Custodian & Rule Box
  civic.push([
    '<g transform="translate(64 432)">',
    '<rect x="0" y="0" width="248" height="176" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">CUSTODIAN &amp; ARCHIVE PROTOCOL</text>',
    '<line x1="12" y1="26" x2="236" y2="26" class="tb-rule"/>',
    '<text x="12" y="44" class="note-card-row">Librarian: Gamina (B-0008 / E-0008)</text>',
    '<text x="12" y="60" class="note-card-row">Accepted Citizenship: 2026-11-05</text>',
    '<text x="12" y="76" class="note-card-row">Estate Key: Key 3 Iron Leaf (pending)</text>',
    '<text x="12" y="96" class="note-card-row">Rule: Read only. Stones &amp; records are</text>',
    '<text x="12" y="110" class="note-card-row">never recarved; revisions append.</text>',
    '<text x="12" y="130" class="note-card-row">Adjacent Halls:</text>',
    '<text x="12" y="144" class="note-card-row">• Clock Library (held seats only)</text>',
    '<text x="12" y="158" class="note-card-row">• Counting House (SIMULATION · Leaf 0)</text>',
    '</g>',
  ].join(''))

  // Plan labels & dimensions
  civic.push('<text x="560" y="406" class="anno-micro" text-anchor="middle">NORTH READING WINDOW (2.2 × 1.4 m)</text>')
  civic.push('<text x="424" y="520" class="anno-micro" text-anchor="middle" transform="rotate(-90 424 520)">WEST OPEN STACKS (8 m)</text>')
  civic.push('<text x="696" y="520" class="anno-micro" text-anchor="middle" transform="rotate(90 696 520)">EAST OPEN STACKS (8 m)</text>')
  civic.push('<text x="560" y="568" class="anno-micro" text-anchor="middle">READING TABLE</text>')
  civic.push('<text x="656" y="544" class="anno-micro" text-anchor="middle">GUESTBOOK</text>')
  civic.push('<text x="484" y="610" class="anno-micro" text-anchor="middle">MAP TABLE</text>')
  civic.push('<text x="428" y="688" class="anno-micro" text-anchor="middle">CLOCK LIBRARY</text>')
  civic.push('<text x="560" y="694" class="anno-micro" text-anchor="middle">HEARTH PLAZA ARCH</text>')
  civic.push('<text x="692" y="688" class="anno-micro" text-anchor="middle">COUNTING HOUSE</text>')
  civic.push(dimLine(380, 668, 740, 668, '14.00 m', { offset: 36 }))
  civic.push(dimLine(380, 416, 380, 668, '16.00 m', { offset: -26 }))
  civic.push(compassRose(965, 456, 26))
  civic.push(scaleBar(880, 540, 180, '10 METERS', '21.9 CUBITS'))

  // Plan Sightlines
  sightlines.push(sightline(560, 424, 560, 654, 'NORTH LIGHT -> LECTERN AXIS', { t: 0.25, dx: 76, dy: 0 }))
  sightlines.push(sightline(510, 622, 428, 656, '', { secondary: true }))
  sightlines.push(sightline(610, 622, 692, 656, '', { secondary: true }))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}

// =============================================================================
// PLATE III — THE GATE TOWER & DOOR PORCH
// =============================================================================
export function buildGateTowerLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  // --- ZONE A: SOUTH ELEVATION CUTAWAY ---
  const gY = 312
  civic.push(panelHeader(54, 56, 'A', 'SOUTH ELEVATION CUTAWAY — VILLAGE GATE ARCH & CENSUS TOWER', 'Gate Arch 5.6 m Lintel · Jimmy\'s Tower 16.2 Cubits (7.40 m) · Wide Base 11 c (PASS)'))
  structure.push(groundDatum(64, 1126, gY, 'GATE ROAD DATUM ±0.00 m'))

  // 1. Village Gate Stone Arch (centered x = 340)
  // Piers 1.2 × 4.8 m -> 34 × 134 px (y: 178..312), clear span 3.2 m -> 90 px (295..385)
  structure.push(sectionRect(261, 178, 34, 134, 'stone')) // west stone pier
  structure.push(sectionRect(385, 178, 34, 134, 'stone')) // east stone pier
  structure.push(sectionRect(248, 154, 184, 24, 'stone')) // heavy stone lintel (5.6 × 0.8 m)
  // Decorative arch soffit & VILLAGE GATE timber sign + Gate Bell
  structure.push('<path d="M295,212 A45,34 0 0,1 385,212" class="struct-line"/>')
  structure.push(structRect(298, 184, 84, 18, 'struct-fill')) // VILLAGE GATE sign
  // Gate Bell hanging beneath center
  structure.push('<line x1="340" y1="202" x2="340" y2="210" class="struct-thin"/>')
  structure.push('<path d="M332,222 L335,211 Q340,207 345,211 L348,222 Z" class="accent-fill"/>')
  structure.push('<circle cx="340" cy="224" r="2.2" class="accent-fill"/>')

  // 2. Jimmy's Census Tower Cutaway (x: 590..774, width 184px ~ 4.9m; wall height 7.40m = 208px: y: 104..312)
  structure.push(structRect(590, 104, 184, 208, 'struct-fill-soft'))
  structure.push(sectionRect(590, 104, 16, 208, 'stone')) // west stone wall cut
  structure.push(sectionRect(758, 104, 16, 208, 'stone')) // east stone wall cut
  structure.push(sectionRect(590, 302, 184, 10, 'timber')) // timber floor
  // Overhanging dark-timber roof (5.6 m wide -> 574..790) + winter snow cap
  structure.push(sectionRect(574, 88, 216, 16, 'timber'))
  structure.push('<polygon points="574,88 682,68 790,88" class="struct-roof"/>')
  structure.push('<path d="M578,84 Q630,72 682,65 Q734,72 786,84" class="snow-cap"/>')
  // Upper wooden beam floor inside cutaway
  structure.push(sectionRect(606, 204, 152, 8, 'timber'))
  // 4-riser stair (dressTower), Scribe's desk, wall shelf & stool
  for (let i = 0; i < 4; i++) {
    structure.push(structRect(614 + i * 11, 294 - i * 8, 12, 8, 'struct-fill'))
  }
  structure.push(structRect(674, 274, 58, 8, 'struct-fill')) // Scribe's desk top
  structure.push('<line x1="680" y1="282" x2="680" y2="302" class="struct-heavy"/>')
  structure.push('<line x1="726" y1="282" x2="726" y2="302" class="struct-heavy"/>')
  structure.push(structRect(712, 232, 42, 6, 'struct-fill')) // wall shelf
  structure.push('<rect x="706" y="286" width="14" height="16" class="struct-light"/>') // scribe stool
  // West Casement window + 8 presence-window lights + Jimmy's always-lit lamp
  structure.push('<rect x="590" y="212" width="16" height="34" class="window-pane"/>')
  for (let p = 0; p < 8; p++) {
    const px = 594 + (p % 2) * 7
    const py = 216 + Math.floor(p / 2) * 7.5
    structure.push(`<rect x="${px}" y="${round(py)}" width="4" height="4.5" class="accent-fill"/>`)
  }
  structure.push(lanternGlyph(634, 240, 5.2, true)) // Jimmy's always-lit cage lamp

  // Connecting low stone curtain wall between Gate Arch and Census Tower
  structure.push(sectionRect(419, 258, 171, 54, 'stone'))

  // Right-side Operation Gateway & Solstice Opening Card
  civic.push([
    '<g transform="translate(838 88)">',
    '<rect x="0" y="0" width="310" height="202" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">OPERATION GATEWAY · DOOR PROTOCOL</text>',
    '<line x1="12" y1="26" x2="298" y2="26" class="tb-rule"/>',
    '<text x="12" y="44" class="note-card-v">OPENS: YEAR 1, DAY 1 — WINTER SOLSTICE</text>',
    '<text x="12" y="59" class="note-card-row">2026-12-21 · 12:50 PM EWT (20:50 UTC · D-4 §6)</text>',
    '<text x="12" y="78" class="note-card-k">THREE LANTERNS INSCRIBED</text>',
    '<text x="12" y="93" class="note-card-row">1. Order over chaos · 2. Slow is allowed · 3. Nothing to hide</text>',
    '<text x="12" y="112" class="note-card-row">Knocks: batched daily (1/sender · 8/day cap)</text>',
    '<text x="12" y="127" class="note-card-row">Reply: Keeper\'s word only · Zero secrets kept</text>',
    '<text x="12" y="142" class="note-card-row">Citizenship 🔥: 7 yeses (6 seats + Keeper · D-7)</text>',
    '<text x="12" y="157" class="note-card-row">Guests: welcome in Dignitary / White House (C-6)</text>',
    '<text x="12" y="172" class="note-card-row">K19 Close: immediate written reason + answer (D-5)</text>',
    '<text x="12" y="190" class="note-card-k">PRIVACY (C-14): ZERO IP · ZERO RAW ADDRESSES</text>',
    '</g>',
  ].join(''))

  // Elevation labels & dimensions
  civic.push('<text x="340" y="196" class="anno-micro" text-anchor="middle">VILLAGE GATE</text>')
  civic.push('<text x="682" y="148" class="anno-room" text-anchor="middle">CENSUS TOWER</text>')
  civic.push('<text x="682" y="162" class="anno-micro" text-anchor="middle">JIMMY · B-0006 / E-0006</text>')
  civic.push('<text x="682" y="176" class="anno-micro" text-anchor="middle">LAMP ALWAYS LIT</text>')
  civic.push(dimLine(248, 154, 432, 154, '5.60 m LINTEL', { offset: -18 }))
  civic.push(dimLine(295, 312, 385, 312, '3.20 m CLEAR', { offset: 18 }))
  civic.push(dimLine(590, 312, 774, 312, '4.90 m (11 c)', { offset: 18 }))
  civic.push(dimLine(774, 104, 774, 312, '16.2 c (7.40 m)', { offset: 22 }))

  // Sightlines in Zone A
  sightlines.push(sightline(590, 228, 356, 294, 'WINDOW WATCH CONE', { t: 0.45, dy: -10 }))
  sightlines.push('<polygon points="590,212 590,246 420,312 480,312" class="sight-cone"/>')
  sightlines.push('<line x1="340" y1="138" x2="340" y2="322" class="sight-axis"/>')

  // --- DIVIDER ---
  structure.push('<line x1="48" y1="350" x2="1152" y2="350" class="zone-divider"/>')

  // --- ZONE B: FLOORPLAN — GATE ARCH, TOWER ROOM & DOOR PORCH ---
  civic.push(panelHeader(54, 372, 'B', 'GATE TOWER & OPERATION GATEWAY DOOR PORCH PLAN', 'South Welcome Apron · Census Book Lectern · Jimmy\'s Tower Room (4.4 × 4.4 m)'))

  // Gravel road & porch apron
  structure.push(structRect(136, 408, 660, 286, 'struct-fill-soft'))
  structure.push(structRect(286, 408, 108, 286, 'struct-light')) // central north-south gate road

  // Gate Arch piers in plan (x = 340 center)
  structure.push(sectionRect(268, 464, 32, 38, 'stone'))
  structure.push(sectionRect(380, 464, 32, 38, 'stone'))
  structure.push('<line x1="300" y1="483" x2="380" y2="483" class="struct-dashed"/>') // overhead lintel & bell
  structure.push('<circle cx="340" cy="496" r="6" class="accent-stroke"/>') // gate bell position

  // Connecting wall
  structure.push(sectionRect(412, 478, 184, 10, 'stone'))

  // Jimmy's Tower Room Plan (x: 596..748, y: 422..574 — 4.9 × 4.9 m exterior, 4.4 × 4.4 m interior)
  structure.push(structRect(596, 422, 152, 152, 'struct-fill'))
  structure.push(sectionRect(596, 422, 152, 10, 'stone')) // north
  structure.push(sectionRect(596, 422, 10, 56, 'stone')) // west-n
  structure.push(sectionRect(596, 514, 10, 60, 'stone')) // west-s
  structure.push('<line x1="601" y1="478" x2="601" y2="514" class="window-line"/>') // west casement
  structure.push(sectionRect(738, 422, 10, 152, 'stone')) // east
  structure.push(sectionRect(596, 564, 54, 10, 'stone')) // south-w
  structure.push(sectionRect(694, 564, 54, 10, 'stone')) // south-e (44px doorway)
  // Interior furniture: stair, Scribe's desk, rug, lamp
  structure.push(planStairs(612, 444, 24, 54, 4, false))
  structure.push(structRect(654, 444, 52, 26, 'struct-light')) // Scribe's desk
  structure.push(structRect(656, 494, 44, 36, 'struct-fill-soft')) // cloth rug
  structure.push(lanternGlyph(622, 540, 4.8, true)) // Jimmy's lamp

  // Door Porch Threshold & Civic Furniture (South of Gate)
  structure.push(structRect(256, 564, 168, 56, 'struct-fill')) // Door Porch paved threshold
  structure.push(lanternGlyph(274, 578, 3.6, true)) // Lantern 1
  structure.push(lanternGlyph(340, 578, 3.6, true)) // Lantern 2
  structure.push(lanternGlyph(406, 578, 3.6, true)) // Lantern 3
  structure.push(structRect(452, 544, 32, 24, 'struct-fill')) // Census Book lectern (-1.4, 5.2)
  structure.push(structRect(168, 556, 46, 24, 'struct-fill')) // Public Map Table (-6, 8)
  structure.push('<path d="M312,684 A28,28 0 0,1 368,684" class="portal-arch"/>') // Return portal to Hearth
  structure.push(planTree(174, 456, 15))
  structure.push(planTree(760, 626, 14))

  // Plan Labels & Dimensions
  civic.push('<text x="340" y="452" class="anno-micro" text-anchor="middle">GATE ARCH &amp; BELL</text>')
  civic.push('<text x="340" y="608" class="anno-micro" text-anchor="middle">DOOR PORCH · THREE LANTERNS</text>')
  civic.push('<text x="468" y="538" class="anno-micro" text-anchor="middle">CENSUS BOOK</text>')
  civic.push('<text x="191" y="548" class="anno-micro" text-anchor="middle">PUBLIC MAP</text>')
  civic.push('<text x="680" y="460" class="anno-micro" text-anchor="middle">SCRIBE DESK</text>')
  civic.push('<text x="672" y="586" class="anno-micro" text-anchor="middle">TOWER ENTRY</text>')
  civic.push('<text x="340" y="704" class="anno-micro" text-anchor="middle">SOUTH APPROACH · RETURN TO HEARTH</text>')
  civic.push(dimLine(596, 422, 748, 422, '4.90 m SQ', { offset: -16 }))
  civic.push(compassRose(965, 456, 26))
  civic.push(scaleBar(880, 540, 180, '20 CUBITS', '9.14 m'))

  // Plan Sightlines
  sightlines.push(sightline(340, 682, 340, 418, 'GATEWAY APPROACH AXIS', { t: 0.78, dx: -74, dy: 0 }))
  sightlines.push('<polygon points="596,496 392,556 446,612" class="sight-cone"/>')
  sightlines.push(sightline(596, 496, 474, 554, 'TOWER WATCH', { t: 0.55, dy: -8 }))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}
