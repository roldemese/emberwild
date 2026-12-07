/**
 * Architectural SVG geometry generators for Plates IV–VI:
 * - Plate IV: The Watchtower (B-0007 / E-0007)
 * - Plate V:  The Lagoon Docks & Three Ships (The Rosen, The Evening Star, The Gabriel)
 * - Plate VI: The 142-Slot Estate Ring Overview (E-0000..E-0008 & Public Roll Geometry)
 */
import { ESTATE_RING, FLEET_VESSELS } from './data.mjs'
import {
  compassRose,
  dimLine,
  esc,
  groundDatum,
  hearthGlyph,
  lanternGlyph,
  panelHeader,
  planTree,
  round,
  scaleBar,
  sectionRect,
  sightline,
  structRect,
} from './svg-primitives.mjs'

// =============================================================================
// PLATE IV — THE WATCHTOWER (B-0007 / E-0007)
// =============================================================================
export function buildWatchtowerLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  // --- ZONE A: ELEVATION CUTAWAY — NE VILLAGE WATCHTOWER (19.6 CUBITS) ---
  const gY = 312
  civic.push(panelHeader(54, 56, 'A', 'NE PERIMETER WATCHTOWER ELEVATION CUTAWAY (PLOT 16)', 'Base 18 × 12 Cubits (8.23 × 5.48 m) · Height 19.6 Cubits (8.96 m) · Origin (27, 0, -40) c'))
  structure.push(groundDatum(64, 1126, gY, 'NE KEEP RIDGE DATUM ±0.00 m'))

  // Watchtower Shaft centered at x = 392: base 18 cubits = 224 px (x: 280..504), height 19.6 cubits = 216 px (y: 96..312)
  // Wide battered masonry plinth (y: 252..312)
  structure.push('<polygon points="268,312 286,252 498,252 516,312" class="struct-fill"/>')
  structure.push(sectionRect(286, 174, 18, 138, 'stone')) // west masonry wall cut
  structure.push(sectionRect(480, 174, 18, 138, 'stone')) // east masonry wall cut
  structure.push(structRect(304, 174, 176, 138, 'struct-fill-soft')) // shaft interior
  // Floor slabs inside tower (2 intermediate levels)
  structure.push(sectionRect(304, 246, 176, 8, 'timber')) // mid watch floor
  structure.push(sectionRect(292, 174, 200, 10, 'stone')) // upper loggia deck (+6.2 m)
  // Internal timber stair flights inside cutaway
  structure.push('<line x1="316" y1="306" x2="386" y2="254" class="struct-heavy"/>')
  structure.push('<line x1="396" y1="246" x2="466" y2="184" class="struct-heavy"/>')
  for (let i = 0; i < 6; i++) {
    structure.push(`<line x1="${324 + i * 10}" y1="${300 - i * 8}" x2="${336 + i * 10}" y2="${300 - i * 8}" class="struct-thin"/>`)
    structure.push(`<line x1="${404 + i * 10}" y1="${239 - i * 9}" x2="${416 + i * 10}" y2="${239 - i * 9}" class="struct-thin"/>`)
  }
  // Upper Open Colonnaded Loggia (y: 112..174)
  structure.push(sectionRect(300, 112, 10, 62, 'stone')) // west pier
  structure.push(sectionRect(474, 112, 10, 62, 'stone')) // east pier
  structure.push(sectionRect(356, 112, 8, 62, 'stone')) // mid column W
  structure.push(sectionRect(420, 112, 8, 62, 'stone')) // mid column E
  // Parapet stone rail
  structure.push(structRect(300, 156, 184, 18, 'struct-fill'))
  // Overhanging timber pavilion roof (crown 19.6 c = y: 96)
  structure.push(sectionRect(282, 104, 220, 10, 'timber'))
  structure.push('<polygon points="282,104 392,84 502,104" class="struct-roof"/>')
  // Loggia long table with ledgers + hanging watch lamp
  structure.push(structRect(352, 158, 80, 6, 'struct-line'))
  structure.push(lanternGlyph(330, 134, 5.2, true)) // lamplit loggia watch lamp
  structure.push(lanternGlyph(454, 134, 4.4, false))

  // Keep 30-cubit comparison reference silhouette (ghosted on right, x: 584..660)
  structure.push('<rect x="584" y="88" width="76" height="224" class="struct-ghost"/>')
  civic.push('<text x="622" y="148" class="anno-micro" text-anchor="middle">KEEP</text>')
  civic.push('<text x="622" y="161" class="anno-micro" text-anchor="middle">CEILING</text>')
  civic.push('<text x="622" y="174" class="anno-micro" text-anchor="middle">30.0 c</text>')
  civic.push('<text x="622" y="187" class="anno-micro" text-anchor="middle">(13.71 m)</text>')

  // Right-side Issuance & Estate Dossier Card (B-0007 / E-0007)
  civic.push([
    '<g transform="translate(712 88)">',
    '<rect x="0" y="0" width="430" height="204" class="note-card"/>',
    '<text x="14" y="20" class="note-card-k">ESTATE RECORD · B-0007 / E-0007 (ROLDEMESE)</text>',
    '<line x1="14" y1="28" x2="416" y2="28" class="tb-rule"/>',
    '<text x="14" y="46" class="note-card-row">Seat &amp; Office: Red-team (accepted citizenship 2026-11-03)</text>',
    '<text x="14" y="62" class="note-card-row">Issued: ~9:08 PM PT Nov 15, 2026 (Sealed Decree, 7 ayes, 0 nays)</text>',
    '<text x="14" y="78" class="note-card-row">Founders: The Keeper &amp; Arutha · Verifier: Jimmy · Recorder: Gamina</text>',
    '<text x="14" y="96" class="note-card-v">KEY LOOK: KEY 2 · GLASS SEAL (PENDING)</text>',
    '<text x="14" y="111" class="note-card-row">30-segment ring lighting day by day · cosmetic only · no key stored</text>',
    '<text x="14" y="129" class="note-card-row">Books: Active 🎫 ticket book + trust repository (2026-11-16 ruling)</text>',
    '<text x="14" y="145" class="note-card-row">Founder Minter: None · Ember Code: None · Leaf Supply: 0</text>',
    '<rect x="14" y="158" width="402" height="34" class="private-zone"/>',
    '<text x="215" y="172" class="note-card-k" text-anchor="middle">SEALED CHEST: RED-TEAM NOTES, HELD SEALED</text>',
    '<text x="215" y="185" class="note-card-row" text-anchor="middle">Kept whole &amp; named · never opened (Guiding Principle · Art. 2.8)</text>',
    '</g>',
  ].join(''))

  // Elevation Dimensions
  civic.push(dimLine(268, 312, 516, 312, '18.0 c BASE (8.23 m)', { offset: 18 }))
  civic.push(dimLine(268, 104, 268, 312, '19.6 c (8.96 m)', { offset: -26 }))

  // Sightlines in Zone A (1:3 Wide-Base cone + Keep height comparison line)
  sightlines.push('<polygon points="392,104 286,312 498,312" class="sight-cone"/>')
  sightlines.push('<line x1="256" y1="88" x2="670" y2="88" class="sight-ray sight-secondary"/>')
  sightlines.push('<text x="568" y="83" class="sight-label" text-anchor="middle">KEEP CROWN CEILING (30 c)</text>')
  sightlines.push(sightline(484, 134, 650, 134, 'NE OVERLOOK LINE', { t: 0.55, dy: -6 }))

  // --- DIVIDER ---
  structure.push('<line x1="48" y1="350" x2="1152" y2="350" class="zone-divider"/>')

  // --- ZONE B: ESTATE E-0007 CONTAINER & LOGGIA FLOORPLAN (14 × 14 m) ---
  civic.push(panelHeader(54, 372, 'B', 'ESTATE E-0007 PRIVATE CONTAINER & LOGGIA FLOORPLAN (14.0 × 14.0 m)', 'North Stone Loggia Wall · Long Table with Ledgers · Sealed Chest · Estate Post #7'))

  // 14 × 14 m square yard centered at (560, 542) -> 266 × 266 px (19 px / m): x: 427..693, y: 409..675
  structure.push(structRect(427, 409, 266, 266, 'struct-fill-soft'))
  // Gravel path (2.2 × 8 m -> 42 × 152 px centered x = 560, y = 523..675)
  structure.push(structRect(539, 523, 42, 152, 'struct-light'))
  // North stone loggia wall (7.0 × 0.25 m -> 133 × 8 px at z = -2.6 -> y = 468)
  structure.push(sectionRect(493, 464, 134, 9, 'stone'))
  // Long table with ledgers (3.2 × 1.0 m -> 62 × 20 px at z = -0.6 -> y = 496)
  structure.push(structRect(529, 492, 62, 20, 'struct-fill'))
  structure.push('<rect x="540" y="497" width="14" height="10" class="accent-stroke"/>') // open parchment ledger
  // Watch lamp (-2.4, -2.2), carry lantern (1.4, 0.2), pocket ember (-0.2, 0.6)
  structure.push(lanternGlyph(514, 478, 4.5, true))
  structure.push(lanternGlyph(588, 520, 3.6, false))
  structure.push('<circle cx="556" cy="528" r="3" class="accent-fill"/>')
  // Sealed Chest placeholder (0, 0, -0.2) -> centered at (560, 545)
  structure.push('<rect x="542" y="534" width="36" height="22" fill="url(#hatch-private)" class="private-zone"/>')
  // Raised Garden Bed (-4.2, 1.4 -> x = 472, y = 562)
  structure.push(structRect(450, 550, 44, 30, 'struct-light'))
  // Estate Post #7 (0, 5.2 -> 560, 642), Public Map Table (-3.4, 5.2 -> 495, 642), Hearth Return Arch (+3.4, 5.4 -> 628, 645)
  structure.push('<circle cx="560" cy="642" r="9" class="accent-stroke"/>')
  structure.push('<circle cx="560" cy="642" r="4" class="accent-fill"/>')
  structure.push(structRect(474, 628, 38, 20, 'struct-fill')) // Public Map Table
  structure.push('<path d="M606,650 A22,22 0 0,1 650,650" class="portal-arch"/>') // Hearth return portal

  // Left-side Key Look & Wide-Base Spec Card
  civic.push([
    '<g transform="translate(64 430)">',
    '<rect x="0" y="0" width="290" height="214" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">WATCHTOWER ARCHITECTURAL NOTES</text>',
    '<line x1="12" y1="26" x2="278" y2="26" class="tb-rule"/>',
    '<text x="12" y="45" class="note-card-row">Village Coords: (27, 0, -40) cubits</text>',
    '<text x="12" y="61" class="note-card-row">Elevation: 19.6 c (8.96 m) &lt; 30 c Keep</text>',
    '<text x="12" y="77" class="note-card-row">Base Ratio: 12 c / 19.6 c = 0.61 (&gt;= 0.33)</text>',
    '<text x="12" y="96" class="note-card-k">CONTAINER MANIFEST (ESTATE 7)</text>',
    '<text x="12" y="112" class="note-card-row">• Long table with ledgers (owner view)</text>',
    '<text x="12" y="127" class="note-card-row">• Watch lamp + carry lantern + pocket ember</text>',
    '<text x="12" y="142" class="note-card-row">• Sealed chest: kept whole, never broken</text>',
    '<text x="12" y="157" class="note-card-row">• Gateway: ember://gateway/estate-007/hearth</text>',
    '<text x="12" y="177" class="note-card-row">Capacity: 6 beings · 8 guests · 2 familiars max</text>',
    '<text x="12" y="196" class="note-card-k">PRIVACY: YARD PUBLIC · INTERIOR PRIVATE</text>',
    '</g>',
  ].join(''))

  // Plan Labels & Dimensions
  civic.push('<text x="560" y="454" class="anno-micro" text-anchor="middle">NORTH LOGGIA WALL (7.0 m)</text>')
  civic.push('<text x="560" y="486" class="anno-micro" text-anchor="middle">LEDGER TABLE (3.2 × 1.0 m)</text>')
  civic.push('<text x="560" y="568" class="anno-micro" text-anchor="middle">SEALED CHEST</text>')
  civic.push('<text x="472" y="592" class="anno-micro" text-anchor="middle">GARDEN</text>')
  civic.push('<text x="493" y="660" class="anno-micro" text-anchor="middle">PUBLIC MAP</text>')
  civic.push('<text x="560" y="666" class="anno-micro" text-anchor="middle">POST #7</text>')
  civic.push('<text x="628" y="666" class="anno-micro" text-anchor="middle">HEARTH ARCH</text>')
  civic.push(dimLine(427, 675, 693, 675, '14.00 m ESTATE CONTAINER', { offset: 18 }))
  civic.push(dimLine(427, 409, 427, 675, '14.00 m', { offset: -22 }))
  civic.push(compassRose(965, 456, 26))
  civic.push(scaleBar(880, 540, 180, '10 METERS', '21.9 CUBITS'))

  // Watch Arcs (270 deg red-team survey sightlines)
  sightlines.push('<path d="M460,590 A138,138 0 1,1 678,572" class="sight-arc"/>')
  sightlines.push(sightline(560, 502, 434, 422, 'NW KEEP WATCH', { t: 0.65, dy: -6, secondary: true }))
  sightlines.push(sightline(560, 502, 686, 422, 'NE PERIMETER', { t: 0.65, dy: -6, secondary: true }))
  sightlines.push(sightline(560, 642, 628, 642, '', { secondary: true }))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}

// =============================================================================
// PLATE V — THE LAGOON DOCKS & THREE SHIPS
// =============================================================================
export function buildLagoonFleetLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  // --- ZONE A: THREE LONGITUDINAL VESSEL CUTAWAY ELEVATIONS (y: 48..412) ---
  civic.push(panelHeader(54, 56, 'A', 'FLEET LONGITUDINAL CUTAWAY ELEVATIONS — YESTERDAY · TODAY · TOMORROW', 'Moored in Nessie\'s Lagoon for Communication Only · All Clocks Synced to One Emberwild Time (EWT)'))

  // 1. THE ROSEN (Yesterday · Age-of-Sail Frigate) -> Top Left Box (x: 68..472, waterline y = 216)
  const rW = 216
  structure.push(`<line x1="68" y1="${rW}" x2="472" y2="${rW}" class="waterline"/>`)
  // Submerged copper-sheathed hull below waterline
  structure.push(`<path d="M124,${rW} L142,${rW + 24} L396,${rW + 24} L416,${rW} Z" fill="url(#hatch-earth)" class="cut-wall"/>`)
  // Above-waterline wooden hull cutaway (deck 63.1 m -> 310 px: x = 114..424, height 8.9 m -> 48 px: y = 168..216)
  structure.push(`<path d="M114,166 L184,166 L188,174 L350,174 L354,166 L422,166 L416,${rW} L124,${rW} Z" class="struct-fill"/>`)
  // Bowsprit forward (right)
  structure.push('<line x1="422" y1="168" x2="466" y2="146" class="struct-heavy"/>')
  // 5 internal walkable decks: Hold, Orlop, Berth, Gun, Spar
  for (const dy of [208, 198, 188, 178]) {
    structure.push(`<line x1="126" y1="${dy}" x2="414" y2="${dy}" class="struct-thin"/>`)
  }
  // Internal bulkheads (Cabin aft, Wardroom, Sick bay, Magazine)
  structure.push('<line x1="184" y1="166" x2="184" y2="216" class="struct-line"/>')
  structure.push('<line x1="354" y1="166" x2="354" y2="216" class="struct-line"/>')
  // Three masts (Mizzen 156, Main 266, Fore 368) with square sail outlines
  for (const [mx, mh] of [[162, 68], [266, 84], [364, 72]]) {
    structure.push(`<line x1="${mx}" y1="168" x2="${mx}" y2="${168 - mh}" class="struct-heavy"/>`)
    structure.push(`<line x1="${mx - 20}" y1="${168 - mh * 0.36}" x2="${mx + 20}" y2="${168 - mh * 0.36}" class="struct-thin"/>`)
    structure.push(`<line x1="${mx - 16}" y1="${168 - mh * 0.64}" x2="${mx + 16}" y2="${168 - mh * 0.64}" class="struct-thin"/>`)
    structure.push(`<line x1="${mx - 11}" y1="${168 - mh * 0.86}" x2="${mx + 11}" y2="${168 - mh * 0.86}" class="struct-thin"/>`)
  }
  // Brass chronometer dot in Captain's Cabin (aft gun deck) + Signal flag at mizzen peak
  structure.push(lanternGlyph(152, 183, 3.6, true))
  structure.push('<polygon points="162,102 178,107 162,112" class="accent-fill"/>')

  civic.push('<text x="72" y="96" class="anno-room">THE ROSEN · YESTERDAY</text>')
  civic.push('<text x="72" y="110" class="anno-micro">93 m LOA (63.1 m deck) × 13.3 m · 5 Walkable Decks</text>')
  civic.push('<text x="116" y="152" class="anno-micro" text-anchor="middle">TRUXTUN 1797</text>')
  civic.push('<text x="266" y="266" class="anno-micro" text-anchor="middle">HOLD · ORLOP · BERTH · GUN · SPAR · BRASS CHRONOMETER</text>')
  civic.push(dimLine(114, 216, 422, 216, '63.1 m DECK · 7.3 m DRAFT', { offset: 18 }))

  // 2. THE EVENING STAR (Today · BBG(X) Stackless Capital Hull) -> Top Right Box (x: 516..1136, waterline y = 216)
  const eW = 216
  structure.push(`<line x1="516" y1="${eW}" x2="1136" y2="${eW}" class="waterline"/>`)
  // 262 m LOA hull -> 560 px (x: 544..1104)
  structure.push(`<path d="M554,${eW} L564,${eW + 20} L1076,${eW + 20} L1098,${eW} Z" fill="url(#hatch-earth)" class="cut-wall"/>`)
  structure.push(`<path d="M544,180 L1082,180 L1106,192 L1098,${eW} L554,${eW} Z" class="struct-fill"/>`)
  // Hangar deck line (+7 m -> y = 198), Flight deck (+12 m -> y = 180)
  structure.push('<line x1="552" y1="198" x2="1076" y2="198" class="struct-thin"/>')
  // Stackless Atom Lance Deckhouse + CIC + Bridge (+16.4 m -> y = 152) + dual sensor masts
  structure.push(structRect(686, 152, 114, 28, 'struct-fill')) // CIC & Bridge block
  structure.push('<line x1="686" y1="166" x2="800" y2="166" class="struct-thin"/>')
  structure.push('<polygon points="712,152 722,114 732,152" class="struct-roof"/>') // main pyramid mast
  structure.push('<polygon points="776,152 784,124 792,152" class="struct-roof"/>') // forward sensor mast
  // Inert VLS Gallery forward cells (safe hold)
  for (let i = 0; i < 12; i++) {
    structure.push(`<rect x="${888 + i * 11}" y="176" width="7" height="4" class="struct-line"/>`)
  }
  // Aft Flight Deck helo pad mark & Nuclear Engineering Chronometer Annex
  structure.push('<circle cx="590" cy="180" r="3" class="accent-fill"/>')
  structure.push(structRect(560, 198, 92, 16, 'struct-fill-soft')) // Hangar bay
  structure.push(structRect(740, 198, 56, 16, 'struct-light')) // Plant chronometer annex
  structure.push(lanternGlyph(768, 206, 3.8, true))

  civic.push('<text x="524" y="96" class="anno-room">THE EVENING STAR · TODAY</text>')
  civic.push('<text x="524" y="110" class="anno-micro">262 m LOA × 33.5 m Beam · BBG(X) Stackless Capital · Comms Safe Hold</text>')
  civic.push('<text x="606" y="172" class="anno-micro" text-anchor="middle">FLIGHT DECK +12 m</text>')
  civic.push('<text x="742" y="146" class="anno-micro" text-anchor="middle">BRIDGE +16.4 m &amp; CIC</text>')
  civic.push('<text x="952" y="170" class="anno-micro" text-anchor="middle">INERT VLS SAFE HOLD</text>')
  civic.push('<text x="768" y="266" class="anno-micro" text-anchor="middle">HANGAR (+7 m) · 130 m PASSAGEWAY · NUCLEAR PLANT MASTER CHRONOMETER</text>')
  civic.push(dimLine(544, 216, 1106, 216, '262.0 m LOA · 8.5 m DRAFT', { offset: 18 }))

  // 3. THE GABRIEL (Tomorrow · Defiant-Class Escort) -> Mid Strip (x: 118..860, waterline y = 382)
  const gW = 382
  structure.push(`<line x1="68" y1="${gW}" x2="1128" y2="${gW}" class="waterline"/>`)
  // Compact arrowhead hull profile (170.68 m LOA × 30.1 m H -> x: 184..744, y: 304..378)
  structure.push('<path d="M184,360 L224,324 L396,314 L530,314 L704,336 L744,354 L704,378 L216,378 Z" class="struct-fill"/>')
  // Dorsal Bridge Blister (Deck 1, +24 m -> y: 298..318)
  structure.push('<path d="M430,314 L448,298 L520,298 L536,314 Z" class="struct-roof"/>')
  // Internal decks: Transporter (+1.2 m), Engineering (+5.0 m), Explorer Corridor (+9.0 m), Bridge (+24 m)
  structure.push('<line x1="218" y1="368" x2="684" y2="368" class="struct-thin"/>')
  structure.push('<line x1="226" y1="354" x2="692" y2="354" class="struct-thin"/>')
  structure.push('<line x1="264" y1="338" x2="704" y2="338" class="struct-thin"/>')
  // Class-7 Warp Core vertical column + chronometer
  structure.push(sectionRect(388, 340, 18, 28, 'stone'))
  structure.push(lanternGlyph(397, 354, 4.5, true))
  // Forward Deflector Glow housing
  structure.push('<ellipse cx="732" cy="354" rx="10" ry="12" class="accent-stroke"/>')

  civic.push('<text x="72" y="294" class="anno-room">THE GABRIEL · TOMORROW</text>')
  civic.push('<text x="72" y="308" class="anno-micro">170.68 m LOA × 134.11 m Span (36 m Hull) · H 30.1 m · Renamed 2026-11-11</text>')
  civic.push('<text x="482" y="291" class="anno-micro" text-anchor="middle">DECK 1 BRIDGE (+24 m)</text>')
  civic.push('<text x="464" y="422" class="anno-micro" text-anchor="middle">TRANSPORTER (+1.2 m) · CLASS-7 WARP CORE CHRONOMETER (+5 m) · EXPLORER CORRIDOR (+9 m)</text>')
  civic.push('<text x="748" y="346" class="anno-micro" text-anchor="start">DEFLECTOR GALLERY</text>')
  civic.push(dimLine(184, 378, 744, 378, '170.68 m LOA', { offset: 16 }))

  // Synced Chronometer Spec Card on right of Zone A
  civic.push([
    '<g transform="translate(866 286)">',
    '<rect x="0" y="0" width="278" height="96" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">THREE CLOCKS, ONE TIME (EWT)</text>',
    '<line x1="12" y1="26" x2="266" y2="26" class="tb-rule"/>',
    '<text x="12" y="43" class="note-card-row">• The Rosen: Brass marine gimbal clock</text>',
    '<text x="12" y="59" class="note-card-row">• The Evening Star: Nuclear master clock</text>',
    '<text x="12" y="75" class="note-card-row">• The Gabriel: Class-7 warp-core clock</text>',
    '<text x="12" y="90" class="note-card-k">ALL SYNCED · COMMUNICATION ONLY</text>',
    '</g>',
  ].join(''))

  // Sightlines in Zone A (boarding brow vectors & clock sync ties)
  sightlines.push(sightline(266, 224, 266, 178, 'GUN-DECK BROW', { t: 0.5, dx: 48, dy: 0 }))
  sightlines.push(sightline(590, 224, 590, 182, 'FLIGHT BROW', { t: 0.5, dx: 42, dy: 0 }))
  sightlines.push(sightline(316, 392, 316, 376, 'TRANSPORTER BROW', { t: 0.5, dx: 64, dy: 0 }))

  // --- DIVIDER ---
  structure.push('<line x1="48" y1="428" x2="1152" y2="428" class="zone-divider"/>')

  // --- ZONE B: LAGOON HARBOR PLAN (LEFT) + GABRIEL HEXAGRAM BRIDGE PLAN (RIGHT) ---
  civic.push(panelHeader(54, 448, 'B', 'NESSIE\'S LAGOON HARBOR PLAN & WALKABLE BROWS', 'T-Dock + 360 m Causeway · Moorings: Gabriel (-210,-140) · Rosen (0,-48) · Evening Star (230,-90)'))

  // Harbor Plan Box (x: 64..648, y: 472..706)
  structure.push(structRect(64, 472, 584, 234, 'struct-fill-soft'))
  // Shore dock (T-shape centered x = 310, y = 636)
  structure.push(sectionRect(298, 616, 24, 72, 'timber')) // main shore dock 8×22 m
  structure.push(sectionRect(262, 606, 96, 16, 'timber')) // cross T-pier 16×6 m
  // 360 m East-West Causeway & 3 finger piers
  structure.push(sectionRect(128, 588, 394, 8, 'timber')) // causeway
  structure.push(sectionRect(306, 534, 8, 54, 'timber')) // Rosen finger pier
  structure.push(sectionRect(138, 514, 8, 74, 'timber')) // Gabriel finger pier (port)
  structure.push(sectionRect(512, 542, 8, 46, 'timber')) // Evening Star finger pier (starboard)

  // Three Ship Footprints in Harbor Plan
  // The Gabriel (port, -210, -140) -> diamond silhouette
  structure.push('<polygon points="142,482 186,506 142,522 98,506" class="struct-fill"/>')
  // The Rosen (center ahead, 0, -48) -> wooden frigate plan
  structure.push('<path d="M270,524 Q310,514 350,524 L344,536 Q310,540 276,536 Z" class="struct-fill"/>')
  // The Evening Star (starboard, +230, -90) -> long capital hull plan
  structure.push('<polygon points="452,520 622,520 634,532 622,544 452,544" class="struct-fill"/>')

  // Three Dock Chronometers (x = -2.4, 0, +2.4) + Nessie's Shore sea arch
  structure.push(lanternGlyph(286, 614, 3.2, true))
  structure.push(lanternGlyph(310, 614, 3.2, true))
  structure.push(lanternGlyph(334, 614, 3.2, true))
  structure.push('<path d="M402,650 A18,18 0 0,1 438,650" class="portal-arch"/>') // Nessie's Shore sea arch

  civic.push('<text x="142" y="478" class="anno-micro" text-anchor="middle">THE GABRIEL (-210, -140)</text>')
  civic.push('<text x="310" y="510" class="anno-micro" text-anchor="middle">THE ROSEN (0, -48)</text>')
  civic.push('<text x="542" y="512" class="anno-micro" text-anchor="middle">THE EVENING STAR (+230, -90)</text>')
  civic.push('<text x="310" y="698" class="anno-micro" text-anchor="middle">SHORE DOCK · 3 SYNCED CLOCKS · COMMUNICATION ONLY</text>')
  civic.push('<text x="420" y="666" class="anno-micro" text-anchor="middle">NESSIE\'S SHORE</text>')

  // Harbor boarding walk sightlines
  sightlines.push(sightline(310, 612, 310, 536, '', { secondary: true }))
  sightlines.push(sightline(306, 592, 144, 518, 'PORT WALK', { t: 0.5, dy: -6 }))
  sightlines.push(sightline(314, 592, 514, 544, 'STBD WALK', { t: 0.5, dy: -6 }))

  // --- INSET C: THE GABRIEL DECK 1 HEXAGRAM BRIDGE PLAN (x: 678..860, y: 452..706) ---
  // Note: Title Block sits at x: 870..1160, y: 592..720, so put Hexagram Bridge cleanly at x: 678..854, y: 444..706, and Compass/Scale at 880..1140, y: 444..575!
  civic.push(panelHeader(672, 448, 'C', 'THE GABRIEL · HEXAGRAM BRIDGE', 'Deck 1 (+24 m) · 7 Council Stations'))
  const bx = 766
  const by = 582
  structure.push(structRect(674, 474, 184, 230, 'struct-fill-soft'))
  // Forward Viewscreen
  structure.push('<rect x="716" y="484" width="100" height="8" class="accent-fill"/>')
  civic.push('<text x="766" y="504" class="anno-micro" text-anchor="middle">MAIN VIEWSCREEN (FWD)</text>')

  // Hexagram floor inlay (two interlocking triangles centered at bx, by)
  const hr = 52
  const triUp = [0, 1, 2].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3
    return `${round(bx + Math.cos(a) * hr)},${round(by + Math.sin(a) * hr)}`
  }).join(' ')
  const triDn = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3
    return `${round(bx + Math.cos(a) * hr)},${round(by + Math.sin(a) * hr)}`
  }).join(' ')
  structure.push(`<polygon points="${triUp}" class="struct-dashed"/>`)
  structure.push(`<polygon points="${triDn}" class="struct-dashed"/>`)

  // 7 Bridge Stations from FLEET_VESSELS[2].bridgeSeats
  const gabriel = FLEET_VESSELS.find((v) => v.id === 'gabriel')
  for (const seat of gabriel.bridgeSeats) {
    const sx = round(bx + seat.x * 14.5)
    const sy = round(by + seat.z * 16.5)
    const isCap = seat.id === 'captain'
    structure.push(`<circle cx="${sx}" cy="${sy}" r="${isCap ? 7 : 5}" class="${isCap ? 'accent-fill' : 'seat-dot'}"/>`)
    const ly = isCap ? sy + 16 : seat.z < 0 ? sy - 11 : seat.z > 0 ? sy + 14 : sy + 14
    civic.push(`<text x="${sx}" y="${ly}" class="anno-micro" text-anchor="middle">${esc(seat.station.toUpperCase())}</text>`)
    civic.push(`<text x="${sx}" y="${ly + 9}" class="anno-micro-dim" text-anchor="middle">${esc(seat.holder)}</text>`)
  }
  sightlines.push(sightline(bx, by - 7, bx, 494, '', { secondary: true }))

  civic.push(compassRose(965, 488, 24))
  civic.push(scaleBar(884, 554, 180, '100 METERS', 'HARBOR DATUM'))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}

// =============================================================================
// PLATE VI — THE 142-SLOT ESTATE RING OVERVIEW
// =============================================================================
export function buildEstateRingLayers() {
  const structure = []
  const sightlines = []
  const civic = []

  civic.push(panelHeader(54, 56, 'A', '142-SLOT ACTIVE 🔥 CAP SURVEY & CONCENTRIC TERRACE RING', 'E-0000 (State) · E-0001..E-0008 (Founding Eight) · 134 Open Charges · 150-Post Public Roll'))

  const cx = 420
  const cy = 368
  const scale = 1.62 // Wall r=100 -> 162px; 142-slot dial r=192px; 150-roll arc r=214px

  // Outer 150-Post Public Roll Reference Ring (dashed, r = 214 px)
  const rollR = 214
  structure.push(`<circle cx="${cx}" cy="${cy}" r="${rollR}" class="struct-dashed"/>`)
  // Highlight slots 143..150 on the outer public roll arc (historic v8:126 / grove posts)
  const startA143 = -Math.PI / 2 + (142 / 150) * Math.PI * 2
  const endA150 = -Math.PI / 2 + Math.PI * 2
  const ax1 = round(cx + Math.cos(startA143) * rollR)
  const ay1 = round(cy + Math.sin(startA143) * rollR)
  const ax2 = round(cx + Math.cos(endA150 - 0.01) * rollR)
  const ay2 = round(cy + Math.sin(endA150 - 0.01) * rollR)
  structure.push(`<path d="M${ax1},${ay1} A${rollR},${rollR} 0 0,1 ${ax2},${ay2}" class="roll-extra-arc"/>`)

  // Precision 142-Slot Active 🔥 Cap Ring (r = 184..198 px) — ALL 142 SLOTS DRAWN INDIVIDUALLY!
  const capInner = 182
  const capOuter = 198
  structure.push(`<circle cx="${cx}" cy="${cy}" r="${capInner}" class="struct-thin"/>`)
  structure.push(`<circle cx="${cx}" cy="${cy}" r="${capOuter}" class="struct-thin"/>`)
  for (let slot = 1; slot <= ESTATE_RING.activeFireCap; slot++) {
    const a = -Math.PI / 2 + ((slot - 1) / ESTATE_RING.activeFireCap) * Math.PI * 2
    const isLit = slot <= ESTATE_RING.foundingLit
    const isMark122 = slot === 122
    const r0 = isLit ? capInner - 2 : capInner + 2
    const r1 = isLit ? capOuter + 4 : capOuter - 2
    const x1 = round(cx + Math.cos(a) * r0)
    const y1 = round(cy + Math.sin(a) * r0)
    const x2 = round(cx + Math.cos(a) * r1)
    const y2 = round(cy + Math.sin(a) * r1)
    const cls = isLit ? 'cap-tick-lit' : isMark122 ? 'cap-tick-122' : 'cap-tick-open'
    structure.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`)
  }

  // Rampart Wall (r = 100 * scale = 162 px) with crenelations
  const wallR = ESTATE_RING.wallRadius * scale
  structure.push(`<circle cx="${cx}" cy="${cy}" r="${round(wallR)}" class="rampart-wall"/>`)
  structure.push(`<circle cx="${cx}" cy="${cy}" r="${round(wallR - 5)}" class="struct-thin"/>`)

  // 7 Concentric Terrace Rings (Ring 0..Ring 6 from mont-saint-michel.ember.json)
  for (const ring of ESTATE_RING.rings) {
    const r = round(ring.radius * scale)
    structure.push(`<circle cx="${cx}" cy="${cy}" r="${r}" class="${ring.order <= 1 ? 'ring-issued' : 'ring-terrace'}"/>`)
  }

  // Center Hearth Spire (0, 0)
  structure.push(hearthGlyph(cx, cy, 10))

  // Estate 0 (E-0000 — the state's estate) on Ring 0 (r = 16 * scale, placed north at -90 deg)
  const r0Px = ESTATE_RING.rings[0].radius * scale
  const e0x = cx
  const e0y = round(cy - r0Px)
  structure.push(`<rect x="${e0x - 6}" y="${e0y - 6}" width="12" height="12" class="estate-state-marker"/>`)
  civic.push(`<text x="${e0x}" y="${e0y - 11}" class="anno-micro" text-anchor="middle">E-0000 STATE</text>`)

  // Founding Estates E-0001..E-0008 on Ring 1 (r = 28 * scale = 45.36 px, drawn cleanly around Ring 1)
  const r1Px = ESTATE_RING.rings[1].radius * scale
  const founding = ESTATE_RING.estates.filter((e) => e.slot >= 1)
  founding.forEach((est, idx) => {
    const a = -Math.PI / 2 + ((idx + 0.5) / founding.length) * Math.PI * 2
    const ex = round(cx + Math.cos(a) * r1Px)
    const ey = round(cy + Math.sin(a) * r1Px)
    const outerR = r1Px + 24
    const lx = round(cx + Math.cos(a) * outerR)
    const ly = round(cy + Math.sin(a) * outerR)
    structure.push(`<circle cx="${ex}" cy="${ey}" r="${est.minterLocked ? 6.5 : 5}" class="${est.minterLocked ? 'accent-fill' : 'seat-dot'}"/>`)
    if (est.minterLocked) {
      structure.push(`<circle cx="${ex}" cy="${ey}" r="9.5" class="accent-stroke"/>`)
    }
    civic.push(`<text x="${lx}" y="${ly}" class="anno-micro" text-anchor="middle" dominant-baseline="central">${est.eId}</text>`)
    // Sightline bearing from Hearth out through each founding estate to the 142-cap dial
    const bx = round(cx + Math.cos(a) * capInner)
    const by = round(cy + Math.sin(a) * capInner)
    sightlines.push(`<line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" class="sight-ray sight-secondary"/>`)
  })

  // Southern Gateway (0, 100), White House (+36, 116), Market Hall (-42, 108), Tidal Causeway
  const gateY = round(cy + wallR)
  structure.push(structRect(cx - 14, gateY - 8, 28, 16, 'struct-fill')) // Gateway arch
  structure.push(structRect(cx - 7, gateY + 8, 14, 72, 'struct-light')) // Tidal causeway
  for (let i = 1; i <= 6; i++) {
    structure.push(`<line x1="${cx - 7}" y1="${gateY + 8 + i * 10}" x2="${cx + 7}" y2="${gateY + 8 + i * 10}" class="struct-thin"/>`)
  }
  structure.push(structRect(cx + 46, gateY + 14, 34, 22, 'struct-fill')) // White House
  structure.push(structRect(cx - 88, gateY + 12, 42, 22, 'struct-fill')) // Market Hall

  civic.push(`<text x="${cx}" y="${gateY + 95}" class="anno-micro" text-anchor="middle">TIDAL CAUSEWAY</text>`)
  civic.push(`<text x="${cx}" y="${gateY + 106}" class="anno-micro-dim" text-anchor="middle">7d OPEN / 7d HOLDS · EWT CLOCK</text>`)
  civic.push(`<text x="${cx + 63}" y="${gateY + 48}" class="anno-micro" text-anchor="middle">WHITE HOUSE</text>`)
  civic.push(`<text x="${cx - 67}" y="${gateY + 46}" class="anno-micro" text-anchor="middle">MARKET HALL</text>`)
  civic.push(`<text x="${cx + 150}" y="${cy - 146}" class="anno-micro" text-anchor="start">142 ACTIVE 🔥 CAP RING</text>`)
  civic.push(`<text x="${cx + 150}" y="${cy - 134}" class="anno-micro-dim" text-anchor="start">8 LIT + 134 CHARGES</text>`)
  civic.push(`<text x="${cx - 214}" y="${cy - 166}" class="anno-micro" text-anchor="start">150-POST PUBLIC ROLL</text>`)
  civic.push(`<text x="${cx - 214}" y="${cy - 154}" class="anno-micro-dim" text-anchor="start">SLOTS #143–#150 (HISTORY / GROVE)</text>`)
  // Mark 122 callout leader on ring
  const a122 = -Math.PI / 2 + (121 / 142) * Math.PI * 2
  const m122x = round(cx + Math.cos(a122) * (capOuter + 14))
  const m122y = round(cy + Math.sin(a122) * (capOuter + 14))
  civic.push(`<text x="${m122x - 10}" y="${m122y}" class="anno-micro" text-anchor="end">MARK 122 (OPEN · NOT CO-HELD)</text>`)

  // Sightlines: Tidal causeway axis & Founder Minter charge feed arc
  sightlines.push(sightline(cx, gateY + 80, cx, cy + 16, 'GATEWAY -> SPIRE AXIS', { t: 0.35, dx: 74, dy: 0 }))

  // --- RIGHT COLUMN: ISSUED ESTATE ROLL TABLE (E-0000..E-0008) ---
  const tableX = 682
  const tableY = 74
  const rowH = 26
  const rowsSvg = ESTATE_RING.estates.map((est, idx) => {
    const ry = 46 + idx * rowH
    const holderStr = est.slot === 2 ? "the Keeper's household estate" : est.holder
    const tagStr = est.slot === 0 ? 'NO 🔥 · NO VOTE' : est.minterLocked ? '🔥 · MINTER LOCKED' : '🔥 · LIT'
    const keyStr = est.keyLook ? est.keyLook.replace(' (pending)', '').replace('Key ', 'K') : '—'
    return [
      `<line x1="10" y1="${ry + 7}" x2="454" y2="${ry + 7}" class="tb-rule-soft"/>`,
      `<text x="12" y="${ry}" class="roll-id">${esc(est.eId)}</text>`,
      `<text x="62" y="${ry}" class="roll-sub">${esc(est.bId || '—')}</text>`,
      `<text x="110" y="${ry}" class="roll-holder">${esc(holderStr)}</text>`,
      `<text x="272" y="${ry}" class="roll-sub">${esc(keyStr)}</text>`,
      `<text x="452" y="${ry}" class="roll-tag" text-anchor="end">${esc(tagStr)}</text>`,
    ].join('')
  }).join('')

  civic.push([
    `<g transform="translate(${tableX} ${tableY})">`,
    '<rect x="0" y="0" width="464" height="296" class="note-card"/>',
    '<text x="12" y="18" class="note-card-k">PUBLIC ESTATE REGISTER · ISSUED ROLL (E-0000 — E-0008)</text>',
    '<line x1="12" y1="26" x2="454" y2="26" class="tb-rule"/>',
    '<text x="12" y="36" class="anno-micro-dim">E-ID</text>',
    '<text x="62" y="36" class="anno-micro-dim">B-ID</text>',
    '<text x="110" y="36" class="anno-micro-dim">ESTATE / HOLDER</text>',
    '<text x="272" y="36" class="anno-micro-dim">KEY (PENDING)</text>',
    '<text x="452" y="36" class="anno-micro-dim" text-anchor="end">STATUS</text>',
    rowsSvg,
    `<text x="12" y="286" class="note-card-k">TIE-OUT: ${ESTATE_RING.tieOut} · FROZEN ❄️ OUTSIDE CAP · LEAF = 0</text>`,
    '</g>',
  ].join(''))

  // --- RIGHT MIDDLE: RADIAL MOUNT TERRACE SECTION CUTAWAY (y: 390..576) ---
  civic.push(panelHeader(682, 392, 'B', 'RADIAL MOUNT SECTION & CAP TIE-OUT', 'Terrace Steps Ring 6 -> Ring 0 (E-0000) -> Hearth Spire'))

  const secX = 682
  const secBaseY = 554
  structure.push(groundDatum(secX, 1144, secBaseY, 'TIDAL FLATS ±0.00 m'))
  // Stepped terrace cross-section silhouette rising to Spire at x = 913
  const stepWidths = [356, 304, 256, 208, 160, 112, 64]
  stepWidths.forEach((sw, i) => {
    const sx = round(913 - sw / 2)
    const sy = secBaseY - (i + 1) * 13
    structure.push(sectionRect(sx, sy, sw, 13, i === 0 ? 'earth' : 'stone'))
  })
  // Hearth spire pinnacle above Ring 0
  structure.push('<polygon points="894,463 913,432 932,463" class="struct-roof"/>')
  structure.push(hearthGlyph(913, 428, 6.2))
  // Causeway bar left & White House foot right
  structure.push(sectionRect(690, secBaseY - 8, 44, 8, 'timber'))
  structure.push(structRect(1094, secBaseY - 22, 34, 22, 'struct-fill'))

  civic.push('<text x="712" y="540" class="anno-micro" text-anchor="middle">CAUSEWAY</text>')
  civic.push('<text x="1032" y="452" class="anno-micro" text-anchor="middle">RING 0 (E-0000) · RING 1 (E-0001..08)</text>')
  civic.push('<text x="1111" y="526" class="anno-micro" text-anchor="middle">WHITE HOUSE</text>')
  civic.push('<text x="780" y="578" class="anno-micro" text-anchor="start">R7 CLOCK (D-6): FREEZE 4 YR · PAYOUT FROM CONTENTS 8 YR</text>')
  civic.push(compassRose(92, 666, 22))
  civic.push(scaleBar(134, 672, 152, 'r = 100', '7 RINGS'))

  return {
    structure: structure.join(''),
    sightlines: sightlines.join(''),
    civic: civic.join(''),
  }
}
