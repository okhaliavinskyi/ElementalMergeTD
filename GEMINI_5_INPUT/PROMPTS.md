# GEMINI 5 INPUT — Референсы и промпты для 4×3 спрайт-листов (Яйца и Враги)

Все файлы разложены по папкам внутри `GEMINI_5_INPUT/`:
- `00_LAYOUT_REFS/` — примеры раскладки 4×3 (золотой дракон как эталон стиля и сетки; кабан как эталон 8-кадрового цикла бега + 4 состояний для врагов).
- `01_EGGS/` — все референсы яиц (базовое светящееся + расколотое из арены, а также 5 стихийных яиц: Fire, Water, Nature, Light, Dark).
- `02_ENEMIES/` — все референсы врагов (Slime, Purple Demon Imp, опционально Boar, Shield Knight, Stone Golem, Magma Golem).

---

## Общие правила загрузки в Gemini

1. **Соотношение сторон**: всегда выбирай / запрашивай **4:3 (горизонтальное)**, чтобы получить ровную сетку **4 колонки × 3 ряда = 12 кадров** (как у драконов в `gemini_4`).
2. **Куда сохранять результаты**: складывай готовые картинки в `GEMINI_OUTPUTS/gemini_5/` (потом движок автоматически нарежет их через `SpriteSheetAutoSlicer.sliceGrid(sheet, 4, 3)`).
3. **Для яиц**: в промптах специально указано **без каменного пьедестала** (на арене уже нарисованы пьедесталы) и **без дракончика внутри** (движок сам выпрыгивает анимированным драконом из расколотой скорлупы).
4. **Для врагов**: все 12 кадров строго совпадают с логикой `src/Game.ts`:
   - **Ряд 1 (кадры 1–4)** + **Ряд 2 (кадры 5–8)**: плавный 8-кадровый цикл ходьбы/бега/прыжка **лицом ВПРАВО** (движок сам делает `flipX` при движении влево).
   - **Ряд 3 (кадры 9–12)**:
     - Кадр 9 — Idle / боевая стойка;
     - Кадр 10 — Атака / рывок;
     - Кадр 11 — Получение урона (`hitFlash`, отшатывание назад);
     - Кадр 12 — Оглушение / заморозка (`freezeTimer`, головокружение / падение).

---

# ЧАСТЬ 1. ЯЙЦА (ПОЯВЛЕНИЕ, ПОКАЧИВАНИЕ, РАСТРЕСКИВАНИЕ, РАСКОЛУПЫВАНИЕ)

## Вариант E0 — Универсальное светящееся яйцо (если нужен 1 лист для всех стихий)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_00_glowing_intact_and_hatched.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the glowing scaly dragon egg from the second reference image (intact glowing egg on the left, broken hatched shell halves on the right), strictly following the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, generous white margins, and hand-painted 2D fantasy game art style with crisp dark outlines from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 distinct frames).
- NO grid lines, NO borders, NO text, NO numbers, NO floor/pedestal, and NO overlapping elements between cells.
- Keep the exact same egg size, scale, ground baseline, and warm amber-orange scaly design across all 12 frames.
- Do NOT draw any baby dragon inside the egg — show only the egg, glowing cracks, magical light burst, shell fragments, and empty broken shell halves.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — Summoning Appearance & Idle Wobble:
1. Materializing spawn: small egg dropping/appearing from a compact golden glow puff just above ground level, slight vertical stretch.
2. Landing squash: intact scaly egg landing firmly on the ground with slight squash compression and tiny golden dust sparkles at the base.
3. Upright settle & wobble left: full intact glowing egg tilting slightly left, warm amber light starting to pulse softly inside the scale seams.
4. Wobble right & first hairline crack: egg tilting slightly right, brighter internal golden glow and the very first tiny glowing hairline crack appearing near the center.

Row 2 — Cracking & Building Pressure:
5. Stronger tilt left: glowing golden-orange jagged cracks spreading across the middle of the shell, warm light shining through.
6. Stronger tilt right: wider glowing fissures radiating across the shell, two tiny shell chips popping off with golden sparks.
7. Intense pre-hatch bulge: egg squashed slightly downward and vibrating with intense bright golden-white light bursting through deep cracks all over the shell.
8. Initial split: top shell cracking open along a jagged seam as a bright upward flare of golden hatching energy bursts out of the crack.

Row 3 — Hatching Burst & Resting Broken Shell:
9. Explosive crack-open: the scaly egg splits cleanly into two left-and-right shell halves flying slightly apart with bright golden energy flash and flying shell shards in the center.
10. Peak burst wide open: the two broken shell halves pushed open wide, radiant golden glow fading at the center, small shell fragments arcing outward.
11. Settling broken halves: the two cracked glowing shell halves resting back on the ground with small shell chips scattered around the base and soft fading sparkles.
12. Final resting empty shell: two clean cracked open scaly shell halves sitting calmly on the ground with a few small flat shell pieces beside them, matching the hatched shell reference closely.
```

---

## Вариант E1 — Огненное яйцо (Fire Dragon Egg)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_01_fire_ref.png`
3. `01_EGGS/egg_00b_hatched_shell.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the Fire Dragon Egg from the second reference image (red-orange layered dragon scales with a glowing flame emblem on the front), hatching into broken shell halves matching the cracked shell structure of the third reference image. Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D cartoon game art style from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames).
- NO stone pedestal under the egg (remove the stone base completely — egg rests directly on invisible ground line).
- NO grid lines, NO borders, NO text, NO numbers, and NO baby dragon inside the shell.
- Keep consistent egg scale, ground baseline, crisp dark outlines, and vibrant red-orange/fiery gold palette across all 12 frames.

FRAME-BY-FRAME SEQUENCE (left to right, top to bottom):
Row 1 — Appearance & Wobble:
1. Summon drop: Fire Egg materializing mid-drop inside a compact fiery spark puff, slightly stretched vertically.
2. Landing squash: intact Fire Egg landing with slight squash impact and small ember sparks at the base.
3. Wobble left: intact Fire Egg tilting slightly left, flame emblem glowing warmly.
4. Wobble right: Fire Egg tilting slightly right, fiery orange aura igniting around the sides and a first tiny glowing crack forming near the flame emblem.

Row 2 — Cracking & Heating Up:
5. Tilt left cracking: bright molten yellow-orange cracks spreading across the red scales, small flames flickering around the shell.
6. Tilt right cracking: deeper glowing lava cracks across the shell, fiery wisps rising, tiny red scale chips popping off.
7. Pre-burst bulge: Fire Egg compressed and vibrating intensely, wrapped in bright flames with blazing white-gold light shining from wide fissures.
8. Top seam split: egg cracking open at the top with a sharp fiery burst and flying embers erupting upward.

Row 3 — Hatching Burst & Empty Broken Shell:
9. Explosive hatch split: Fire Egg breaking cleanly into two red-orange scaly shell halves pushed apart by a bright flame flash and flying embers.
10. Wide burst peak: both cracked red scaly shell halves wide open, glowing hot orange inside, small shell fragments and sparks scattering outward.
11. Settling fire shell: two cracked red-orange scaly halves resting on the ground, warm ember glow fading inside, scattered shell shards around.
12. Final resting broken shell: calm open empty Fire Egg shell halves on the ground with soft residual warmth inside and a few small red scale fragments nearby.
```

---

## Вариант E2 — Водное яйцо (Water Dragon Egg)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_02_water_ref.png`
3. `01_EGGS/egg_00b_hatched_shell.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the Water Dragon Egg from the second reference image (glossy sky-blue and cyan dragon scales with a crystal water drop emblem on the front), hatching into broken shell halves matching the cracked shell structure of the third reference image. Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D cartoon game art style from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames).
- NO stone pedestal under the egg (remove the stone base completely — egg rests directly on invisible ground line).
- NO grid lines, NO borders, NO text, NO numbers, and NO baby dragon inside the shell.
- Keep consistent egg scale, ground baseline, crisp dark outlines, and vibrant aqua-blue/cyan palette across all 12 frames.

FRAME-BY-FRAME SEQUENCE (left to right, top to bottom):
Row 1 — Appearance & Wobble:
1. Summon drop: Water Egg materializing mid-drop inside a compact splash of glowing blue water droplets, slightly stretched vertically.
2. Landing squash: intact Water Egg landing with slight squash impact and tiny water droplets bouncing at the base.
3. Wobble left: intact Water Egg tilting slightly left, glossy blue water drop emblem shimmering.
4. Wobble right: Water Egg tilting slightly right, swirling water ribbons beginning to wrap around it and a first tiny glowing cyan crack appearing.

Row 2 — Cracking & Surging:
5. Tilt left cracking: glowing ice-blue and white fissures spreading across the blue scales, swirling water arcs around the shell.
6. Tilt right cracking: deeper glowing cyan cracks across the egg, water droplets and tiny blue shell chips popping off.
7. Pre-burst bulge: Water Egg compressed and vibrating intensely, glowing bright aqua-white through wide cracks with swirling water rings.
8. Top seam split: egg cracking open at the top with a sparkling splash of cyan water light bursting upward.

Row 3 — Hatching Burst & Empty Broken Shell:
9. Explosive hatch split: Water Egg breaking cleanly into two blue scaly shell halves pushed apart by a bright aqua splash burst and flying droplets.
10. Wide burst peak: both cracked blue scaly shell halves wide open, glowing cyan-white inside, small blue shell fragments and water drops arcing outward.
11. Settling water shell: two cracked blue scaly halves resting on the ground, soft glowing mist fading inside, small shell chips and droplets around.
12. Final resting broken shell: calm open empty Water Egg shell halves on the ground with glossy blue scales and a few small shell fragments nearby.
```

---

## Вариант E3 — Яйцо природы (Nature Dragon Egg)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_03_nature_ref.png`
3. `01_EGGS/egg_00b_hatched_shell.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the Nature Dragon Egg from the second reference image (layered emerald-green leafy scales with a bright green leaf emblem on the front), hatching into broken shell halves matching the cracked shell structure of the third reference image. Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D cartoon game art style from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames).
- NO stone pedestal under the egg (remove the stone base completely — egg rests directly on invisible ground line).
- NO grid lines, NO borders, NO text, NO numbers, and NO baby dragon inside the shell.
- Keep consistent egg scale, ground baseline, crisp dark outlines, and vibrant forest/emerald green and sunlit lime-gold palette across all 12 frames.

FRAME-BY-FRAME SEQUENCE (left to right, top to bottom):
Row 1 — Appearance & Wobble:
1. Summon drop: Nature Egg materializing mid-drop inside a compact burst of glowing green pollen and tiny leaves, slightly stretched vertically.
2. Landing squash: intact Nature Egg landing with slight squash impact and tiny bright leaves bouncing at the base.
3. Wobble left: intact Nature Egg tilting slightly left, central leaf emblem glowing softly.
4. Wobble right: Nature Egg tilting slightly right, small leafy vines curling around the sides and a first tiny sunlit lime-green crack appearing.

Row 2 — Cracking & Blooming:
5. Tilt left cracking: bright golden-green fissures spreading between the leaf scales, tiny glowing vines and sparkles wrapping around.
6. Tilt right cracking: deeper glowing lime cracks across the egg, tiny green leaf-scale chips and floating leaves popping off.
7. Pre-burst bulge: Nature Egg compressed and vibrating intensely, radiating warm emerald-gold light through wide fissures with swirling leaves.
8. Top seam split: egg cracking open at the top with a bright burst of golden-green nature magic and fluttering leaves erupting upward.

Row 3 — Hatching Burst & Empty Broken Shell:
9. Explosive hatch split: Nature Egg breaking cleanly into two green leaf-scaled shell halves pushed apart by a bright emerald-gold flash and flying leaves.
10. Wide burst peak: both cracked green scaly shell halves wide open, glowing sunlit lime inside, small leaf-scale fragments and pollen sparkles scattering outward.
11. Settling nature shell: two cracked green leaf-scaled halves resting on the ground, soft warm green glow fading inside, tiny leaves and shell chips around.
12. Final resting broken shell: calm open empty Nature Egg shell halves on the ground with a few small green scale pieces and tiny leaves nearby.
```

---

## Вариант E4 — Яйцо света (Light Dragon Egg)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_04_light_ref.png`
3. `01_EGGS/egg_00b_hatched_shell.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the Light Dragon Egg from the second reference image (radiant golden faceted dragon scales with a glowing sun emblem on the front), hatching into broken shell halves matching the cracked shell structure of the third reference image. Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D cartoon game art style from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames).
- NO stone pedestal under the egg (remove the stone base completely — egg rests directly on invisible ground line).
- NO grid lines, NO borders, NO text, NO numbers, and NO baby dragon inside the shell.
- Keep consistent egg scale, ground baseline, crisp dark outlines, and luminous golden-yellow/warm white palette across all 12 frames.

FRAME-BY-FRAME SEQUENCE (left to right, top to bottom):
Row 1 — Appearance & Wobble:
1. Summon drop: Light Egg materializing mid-drop inside a compact cluster of golden star sparkles, slightly stretched vertically.
2. Landing squash: intact Light Egg landing with slight squash impact and tiny golden stars twinkling at the base.
3. Wobble left: intact Light Egg tilting slightly left, sun emblem shining softly.
4. Wobble right: Light Egg tilting slightly right, golden starlight aura brightening around it and a first tiny glowing white-gold crack forming.

Row 2 — Cracking & Radiating:
5. Tilt left cracking: bright radiant white-gold fissures spreading across the golden scales, four-pointed sparkles twinkling nearby.
6. Tilt right cracking: deeper shining cracks across the egg, golden dust and tiny crystal-gold shell chips popping off.
7. Pre-burst bulge: Light Egg compressed and vibrating intensely, blazing warm white-gold light pouring through wide cracks with shimmering starlight.
8. Top seam split: egg cracking open at the top with a brilliant sunbeam burst and golden stars shooting upward.

Row 3 — Hatching Burst & Empty Broken Shell:
9. Explosive hatch split: Light Egg breaking cleanly into two golden scaly shell halves pushed apart by a radiant starburst flash and flying sparkles.
10. Wide burst peak: both cracked golden shell halves wide open, glowing bright sunlit white-gold inside, small golden shell shards and star sparkles scattering outward.
11. Settling light shell: two cracked golden scaly halves resting on the ground, gentle warm glow fading inside, small golden chips around.
12. Final resting broken shell: calm open empty Light Egg shell halves on the ground with soft shimmer inside and a few small golden shell fragments nearby.
```

---

## Вариант E5 — Яйцо тьмы (Dark Dragon Egg)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png`
2. `01_EGGS/egg_05_dark_ref.png`
3. `01_EGGS/egg_00b_hatched_shell.png`

**Промпт:**
```text
Create a 2D game animation sprite sheet of the Dark Dragon Egg from the second reference image (deep amethyst-purple dragon scales with a glowing lavender crescent moon emblem on the front), hatching into broken shell halves matching the cracked shell structure of the third reference image. Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D cartoon game art style from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames).
- NO stone pedestal under the egg (remove the stone base completely — egg rests directly on invisible ground line).
- NO grid lines, NO borders, NO text, NO numbers, and NO baby dragon inside the shell.
- Keep consistent egg scale, ground baseline, crisp dark outlines, and rich dark violet/neon magenta-purple palette across all 12 frames.

FRAME-BY-FRAME SEQUENCE (left to right, top to bottom):
Row 1 — Appearance & Wobble:
1. Summon drop: Dark Egg materializing mid-drop inside a compact swirl of violet shadow mist and tiny purple stars, slightly stretched vertically.
2. Landing squash: intact Dark Egg landing with slight squash impact and tiny magenta-purple sparks at the base.
3. Wobble left: intact Dark Egg tilting slightly left, glowing crescent moon emblem pulsing.
4. Wobble right: Dark Egg tilting slightly right, swirling neon-purple energy ribbons starting to orbit the egg and a first tiny glowing violet crack appearing.

Row 2 — Cracking & Surging:
5. Tilt left cracking: bright magenta-violet fissures spreading across the dark purple scales, shadowy energy wisps curling around.
6. Tilt right cracking: deeper glowing violet-white cracks across the egg, tiny amethyst shell chips and purple sparks popping off.
7. Pre-burst bulge: Dark Egg compressed and vibrating intensely, bright neon violet-white energy shining from wide cracks with swirling arcane rings.
8. Top seam split: egg cracking open at the top with an upward burst of bright purple arcane light and shadow wisps.

Row 3 — Hatching Burst & Empty Broken Shell:
9. Explosive hatch split: Dark Egg breaking cleanly into two purple scaly shell halves pushed apart by a bright violet-magenta arcane flash and flying shards.
10. Wide burst peak: both cracked purple scaly shell halves wide open, glowing luminous lavender inside, small dark-purple shell fragments and sparks scattering outward.
11. Settling dark shell: two cracked purple scaly halves resting on the ground, soft violet mist fading inside, small shell chips around.
12. Final resting broken shell: calm open empty Dark Egg shell halves on the ground with subtle purple shimmer inside and a few small amethyst shell fragments nearby.
```

---

# ЧАСТЬ 2. ВРАГИ (8-КАДРОВЫЙ ЦИКЛ ДВИЖЕНИЯ ВПРАВО + 4 СОСТОЯНИЯ)

> **Важно:** во всех промптах ниже персонаж смотрит **ВПРАВО** (3/4 профиль вправо), чтобы спрайт-листы напрямую работали в движке `ElementalTD_Gemini` так же, как уже работает `18_enemy_boar_anim_sheet.png`!

---

## Враг M1 — Зелёный слизень (`slime`)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон стиля и 4×3 сетки)*
2. `02_ENEMIES/enemy_01_slime_ref.png` *(референс слизня)*

**Промпт:**
```text
Create a 2D game animation sprite sheet of the cute translucent green Slime character from the second reference image (glossy emerald-green jelly body with inner bubbles, big dark shiny eyes, cute smiling mouth, wavy gooey base), strictly following the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D fantasy game illustration style with clean dark outlines from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames total).
- NO grid lines, NO borders, NO text, NO numbers, NO ground shadows touching cell edges.
- Character MUST face RIGHT (3/4 side view facing right) in EVERY frame, keeping identical character design, size, color, glossy highlights, and consistent ground baseline across all 12 frames.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — 8-Frame Bouncy Hop Cycle (Frames 1–4, facing RIGHT):
1. Anticipation squash: slime squashed low and wide on the ground, leaning slightly back, preparing to leap right, happy determined eyes.
2. Push-off launch: slime stretching diagonally upward and forward to the right, bottom goo pulling off the ground with 2 tiny droplets.
3. Rising mid-air stretch: slime elongated upward in mid-hop leaning forward-right, joyful open smile, small trailing droplets below.
4. High apex float: slime rounded and plump at the peak of its hop in mid-air, tilted slightly forward-right.

Row 2 — 8-Frame Bouncy Hop Cycle (Frames 5–8, facing RIGHT, loops smoothly back to Frame 1):
5. Descending stretch: slime tilting downward-right as it falls toward the ground, bottom edge reaching forward.
6. Impact squash: slime landing on the ground heavily flattened wide with gooey base ripples splashing slightly outward.
7. Elastic rebound: slime bouncing upward slightly taller and narrower as it recovers shape from the landing.
8. Settle glide: slime returning to its plump dome shape sliding slightly right on its wavy base, ready to loop seamlessly into Frame 1.

Row 3 — Special Combat States (Frames 9–12, facing RIGHT):
9. Idle alert: calm plump green slime resting on the ground with a cute cheerful smile and slight gentle sheen.
10. Attack lunge: angry determined slime leaning far forward to the right with mouth open wide in a gooey chomp/headbutt lunge, brows furrowed.
11. Hit / Hurt recoil: slime jolted backward to the left in pain, squeezed awkwardly with eyes tightly shut (> <), grimacing mouth, and a few tiny green droplets flying off.
12. Stunned / Dizzy defeat: slime melted flat into a wobbly puddle on the ground with dizzy spiral eyes and a dazed wavy mouth.
```

---

## Враг M2A — Фиолетовый демон-бес (`imp`)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон стиля и 4×3 сетки)*
2. `00_LAYOUT_REFS/layout_ref_4x3_enemy_boar.png` *(эталон фаз 8-кадрового галопа + удара и стана)*
3. `02_ENEMIES/enemy_02_imp_demon_ref.png` *(референс фиолетового беса)*

**Промпт:**
```text
Create a 2D game animation sprite sheet of the fierce purple quadrupedal Demon Imp creature from the third reference image (muscular violet-purple body, curved brown horns, glowing yellow eyes, sharp toothy grin, dorsal back spikes, clawed paws, pointed devil tail). Match the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D fantasy game art style with dark outlines from the first reference image, and follow the dynamic 8-frame galloping run cycle + 4 state poses motion structure shown in the second reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames total).
- NO grid lines, NO borders, NO text, NO numbers, NO floor shadows crossing cell edges.
- Character MUST face RIGHT (3/4 side profile facing right) in EVERY frame, keeping identical horns, spikes, glowing yellow eyes, tail, proportions, and scale across all 12 frames.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — 8-Frame Quadrupedal Gallop Run Cycle (Frames 1–4, facing RIGHT):
1. Full extended bound: body stretched horizontally lunging right, front clawed arms reaching far forward, hind legs stretched straight back, tail streaming behind.
2. Front paw strike: front paws planting downward on the ground to catch weight, hind legs starting to tuck forward under the torso.
3. Gathered coil: spine arched up as hind legs tuck tightly underneath toward the front legs, head lowered aggressively forward.
4. Tight spring crouch: all four limbs compressed closely under the body like a coiled spring, ready to explode forward.

Row 2 — 8-Frame Quadrupedal Gallop Run Cycle (Frames 5–8, facing RIGHT, loops smoothly into Frame 1):
5. Hind leg push-off: hind paws planting firmly as front claws lift off the ground, torso driving forward-right.
6. Mid-stride thrust: powerful push from hind legs launching the imp forward and slightly upward, front paws reaching out ahead.
7. Airborne leap: all four paws off the ground mid-leap leaning forward-right, snarling excitedly, tail whipping up.
8. Pre-landing reach: stretched mid-air reaching front paws toward the ground, transitioning seamlessly back into Frame 1.

Row 3 — Special Combat States (Frames 9–12, facing RIGHT):
9. Alert idle crouch: low predatory four-legged stance facing right, claws planted, tail curled up, glowing yellow eyes glaring forward.
10. Attack lunge: ferocious forward pounce with one clawed paw slashing wide forward-right and fanged jaws snapping open.
11. Hit / Hurt recoil: jolted backward rearing up onto hind legs in pain, eyes squeezed shut, front claws flailing back defensively.
12. Stunned / Dizzy collapse: sprawled flat on its belly with limbs splayed out, head slumped down, dazed spiral eyes and tongue slightly out.
```

---

## Враг M2B *(опционально)* — Фиолетовый кабан в едином 2D-стиле (`imp` boar)

> Используй этот промпт, только если хочешь оставить в игре **кабана** вместо демона-беса, но перерисовать его из 3D/пластилинового стиля в единый **2D hand-painted стиль с тёмным контуром**, как у всех драконов и врагов.

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон 2D hand-painted стиля с контуром)*
2. `00_LAYOUT_REFS/layout_ref_4x3_enemy_boar.png` *(эталон всех 12 поз кабана)*

**Промпт:**
```text
Redraw the entire 4 columns by 3 rows (12 frames total) purple charging Boar animation sprite sheet from the second reference image in the exact 2D hand-painted fantasy game illustration style with crisp dark cartoon outlines, painterly shading, and rich colors of the golden dragon sheet in the first reference image.

CRITICAL RULES:
- Keep the EXACT same 12 poses, facing RIGHT direction, proportions, angry expression, spiky purple mane, pink snout, white tusks, curly tail, and animation sequence from the second reference image (Frames 1–8 galloping run cycle, Frame 9 standing idle, Frame 10 head-down charge, Frame 11 rearing hurt recoil, Frame 12 stunned dizzy sprawl with spiral eyes).
- Upgrade the rendering from smooth 3D clay to crisp 2D hand-painted game art with clean dark ink outlines, subtle fur/bristle brushwork, and rich warm highlights matching the dragon sprite sheets.
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background, strictly 4 evenly spaced columns × 3 evenly spaced rows, NO grid lines, NO borders, NO text, NO numbers.
```

---

## Враг M3 — Скелет-рыцарь со щитом (`shield_knight`)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон стиля и 4×3 сетки)*
2. `02_ENEMIES/enemy_03_shield_knight_ref.png` *(референс рыцаря-скелета)*

**Промпт:**
```text
Create a 2D game animation sprite sheet of the armored Skeleton Shield Knight character from the second reference image (chibi-proportioned skeleton warrior wearing a weathered steel helmet, pauldrons, chestplate, red neck scarf, red tabard with leather belt, steel greaves, holding a wooden kite shield with iron rim in one hand and a short broadsword in the other). Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D fantasy game art style with dark outlines from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames total).
- NO grid lines, NO borders, NO text, NO numbers, NO ground shadows touching cell edges.
- Character MUST face RIGHT (3/4 side view facing right, marching toward the right) in EVERY frame, keeping identical armor details, wooden iron-rimmed shield, broadsword, red scarf, proportions, and consistent ground baseline across all 12 frames.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — 8-Frame Armored March Walk Cycle (Frames 1–4, facing RIGHT):
1. Contact step A: front leg stepping forward heel-down to the right, back leg extended behind, shield held forward-right, sword arm swung slightly back.
2. Down step A: body lowered slightly absorbing step weight, knees slightly bent, red scarf bouncing gently.
3. Passing step A: back leg lifting and passing forward beside the planted front leg, torso slightly more upright, shield steady.
4. High point A: lifting slightly onto front foot as the swinging knee rises forward, sword arm swinging slightly forward.

Row 2 — 8-Frame Armored March Walk Cycle (Frames 5–8, facing RIGHT, loops smoothly into Frame 1):
5. Contact step B: opposite leg stepping forward to the right, shield slightly raised forward, sword angled low and ready.
6. Down step B: weight settling onto the opposite foot, slight armored bob downward, tabard swaying.
7. Passing step B: trailing leg passing through center, helmet tilted determinedly forward-right.
8. High point B: rising slightly before planting the next stride, transitioning seamlessly back into Frame 1.

Row 3 — Special Combat States (Frames 9–12, facing RIGHT):
9. Shield brace idle: sturdy guard stance facing right, feet planted shoulder-width apart, wooden-iron shield held protectively in front, sword poised at the ready.
10. Sword slash attack: dynamic forward lunge to the right swinging the broadsword in a strong horizontal-diagonal slash forward while balancing with the shield.
11. Hit / Hurt recoil: staggering backward to the left from an impact, shield jolted slightly aside, helmet tipped slightly back, skeleton jaw dropped open in shock.
12. Stunned / Dizzy defeat: slumped down onto one knee with shield resting on the ground, sword drooping, helmet slightly crooked, and cute dizzy spiral stars floating just above the helmet.
```

---

## Враг M4 — Каменный голем-босс (`stone_golem`)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон стиля и 4×3 сетки)*
2. `02_ENEMIES/enemy_04_stone_golem_ref.png` *(референс каменного голема)*

**Промпт:**
```text
Create a 2D game animation sprite sheet of the massive mossy Stone Golem Boss from the second reference image (hulking grey rock creature built of angular stone slabs, glowing bright cyan geometric runes carved on its shoulders, chest, and forearms, glowing cyan eyes, green moss patches and tiny vines on its shoulders and joints, huge heavy stone fists). Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D fantasy game art style with dark outlines from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames total).
- NO grid lines, NO borders, NO text, NO numbers, NO floor shadows crossing cell edges.
- Character MUST face RIGHT (3/4 side view facing right, stomping toward the right) in EVERY frame, keeping identical stone geometry, glowing cyan runes, moss placement, proportions, scale, and consistent ground baseline across all 12 frames.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — 8-Frame Heavy Lumbering Walk Cycle (Frames 1–4, facing RIGHT):
1. Heavy contact A: right stone foot stomping forward onto the ground, heavy left arm swung forward, right arm swung back, massive torso leaning slightly forward-right.
2. Heavy weight drop A: body sinking slightly under colossal stone weight, knees bent, broad shoulders shifting forward.
3. Slow passing A: trailing left leg lifting heavily off the ground while passing forward, huge fists swinging near hips.
4. High heave A: massive body lifting slightly as left knee drives forward-right and right fist starts swinging forward.

Row 2 — 8-Frame Heavy Lumbering Walk Cycle (Frames 5–8, facing RIGHT, loops smoothly into Frame 1):
5. Heavy contact B: left stone foot planting forward to the right, right giant fist swung forward, left fist back.
6. Heavy weight drop B: weighty downward compression on impact, glowing cyan runes pulsing brightly.
7. Slow passing B: trailing right foot lifting heavily off the ground, torso twisting slightly with momentum.
8. High heave B: shoulders rising before the next stomp, transitioning smoothly back into Frame 1.

Row 3 — Special Combat States (Frames 9–12, facing RIGHT):
9. Menacing idle stance: towering planted stance facing right, chest puffed out, massive fists clenched at the sides, bright glowing cyan eyes and runes.
10. Heavy slam attack: leaning forward-right bringing both massive stone fists crashing downward in a powerful ground-smash punch.
11. Hit / Hurt recoil: heavy torso jolted backward to the left from a big hit, head tilted back, fists pulled up defensively, 2–3 tiny loose rock pebbles flaking off.
12. Stunned / Cracked slump: hunched forward onto one knee supporting itself with one heavy fist on the ground, head drooping, cyan eyes and runes noticeably dimmed.
```

---

## Враг M5 — Лавовый голем — финальный босс (`magma_golem`)

**Прикрепить файлы:**
1. `00_LAYOUT_REFS/layout_ref_4x3_dragon.png` *(эталон стиля и 4×3 сетки)*
2. `02_ENEMIES/enemy_05_magma_golem_ref.png` *(референс лавового голема)*

**Промпт:**
```text
Create a 2D game animation sprite sheet of the enraged Magma Golem Final Boss from the second reference image (colossal dark volcanic obsidian-rock body split by blazing orange-yellow molten lava cracks, glowing fiery eyes, roaring lava-filled jagged mouth, small volcanic chimneys on its shoulders emitting light wisps of grey smoke and tiny embers, massive magma-crusted fists). Strictly follow the exact 4 columns by 3 rows (12 frames total) grid layout, spacing, and crisp hand-painted 2D fantasy game art style with dark outlines from the first reference image.

CRITICAL LAYOUT RULES:
- 4:3 horizontal aspect ratio, pure solid flat white (#FFFFFF) background.
- Strictly 4 evenly spaced columns and 3 evenly spaced rows (12 frames total).
- NO grid lines, NO borders, NO text, NO numbers, NO floor shadows crossing cell edges.
- Keep smoke wisps compact and well inside each cell so they NEVER touch or bleed into neighboring frames.
- Character MUST face RIGHT (3/4 side view facing right, charging/stomping toward the right) in EVERY frame, keeping identical volcanic rock silhouette, glowing lava fissures, shoulder vents, proportions, scale, and ground baseline across all 12 frames.

FRAME-BY-FRAME ANIMATION SEQUENCE (left to right, top to bottom):
Row 1 — 8-Frame Aggressive Heavy Charge-Walk Cycle (Frames 1–4, facing RIGHT):
1. Heavy stomp A: right volcanic foot slamming forward to the right, torso hunched aggressively forward, left molten fist swung forward, right fist back.
2. Impact crouch A: heavy downward weight transfer, lava cracks blazing brighter, compact smoke puffs rising slightly from shoulder vents.
3. Momentum passing A: trailing left leg lifting forward powerfully, huge magma fists driving through the swing.
4. Forward surge A: towering shoulders rising as left knee drives forward-right and right fist swings forward.

Row 2 — 8-Frame Aggressive Heavy Charge-Walk Cycle (Frames 5–8, facing RIGHT, loops smoothly into Frame 1):
5. Heavy stomp B: left volcanic foot stomping forward to the right, right giant molten fist swung forward, mouth snarling with orange firelight.
6. Impact crouch B: heavy rock-crushing compression on impact, tiny orange sparks flaring near the fists.
7. Momentum passing B: trailing right foot lifting forward, muscular magma torso twisting into the stride.
8. Forward surge B: raising momentum for the next stomp, transitioning smoothly back into Frame 1.

Row 3 — Special Combat States (Frames 9–12, facing RIGHT):
9. Enraged roar stance: wide grounded boss stance facing right, head thrown slightly back with roaring fiery mouth wide open, shoulder vents puffing compact smoke, fists clenched.
10. Molten slam attack: ferocious forward-right lunge slamming a blazing molten fist forward and downward with a compact burst of orange fire sparks.
11. Hit / Hurt recoil: staggered backward to the left from a heavy strike, arms flung slightly back, eyes narrowed in fury, tiny glowing embers scattering off.
12. Stunned / Cooling slump: collapsed heavily onto one knee leaning on one dark-crusted fist, head hanging low, lava cracks and fiery eyes noticeably dimmed to dull orange.
```
