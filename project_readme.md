# Noel & Co. — Stamp Trail: The Midnight Christmas Journey

A retro pixel-art holiday brand campaign web game built with **plain HTML, CSS, and JavaScript**—zero external libraries, frameworks, images, or audio files.

Explore a cozy midnight Christmas village, complete five festive mini-games to collect the **M • E • R • R • Y** stamps, light up the cobblestone trail step by step, and unlock the Grand Christmas Tree finale to claim your VIP holiday reward.

---

## Brand & Visual Theme

* **Made-Up Brand:** **Noel & Co.** (featuring a code-drawn SVG pixel-stamp emblem)
* **Setting:** Cozy Christmas Village at midnight
* **Visual Style:** Retro 16-bit pixel-art aesthetic rendered via HTML5 `<canvas>` and crisp pixel-bordered CSS UI
* **Colour System (Palette F — Christmas Luxury + Cold Midnight Accents):**
  * **Midnight Charcoal:** `#202020` (Main backgrounds)
  * **Deep Burgundy:** `#3D2428` (Cards, panels, primary actions)
  * **Antique Gold:** `#B68A48` / `#FFD166` (Buttons, stamps, glowing trails, highlights)
  * **Warm Champagne:** `#E8D9B9` (Headings and important text)
  * **Snow Ivory:** `#F7F1E8` (Readable text and falling snow)
  * **Cold Midnight Accents:** `#0E1628`, `#172440`, `#9CC2E5` (Night sky, snowy landscape, winter UI)

---

## Gameplay & Progressive Stamp Trail

Players start at the **Village Entrance** and follow a snowy cobblestone path through five workshops. Paths remain unlit until the preceding workshop is completed—lighting up in glowing Antique Gold as each new level unlocks.

| Level | Workshop | Mini-Game | Objective | Stamp Earned |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Festive Bakery** | *Treat Catch* | Move the baker's tray to catch 10 falling cookies, marshmallows, and candies while dodging burnt coal. | **M** |
| **2** | **Toy Workshop** | *Toy Pair Match* | Flip cards on a 4×3 grid to match all 6 holiday toy pairs before time runs out. | **E** |
| **3** | **Snowy Post Office** | *Express Letter Sorter* | Sort 12 wax-sealed letters into the Gold (Left) or Burgundy (Right) mailbags before the timer ends. | **R** |
| **4** | **Carol Bell Tower** | *Midnight Chime* | Watch and listen to the 4 golden bells, then repeat the melody across 4 rounds. | **R** |
| **5** | **Winter Lodge** | *Gift Ribbon Timing* | Stop the moving pointer inside the glowing Golden Target Zone to tie 3 luxury gift boxes. | **Y** |

### The 3-Stage Grand Christmas Tree Finale
Once all 5 stamps (**M-E-R-R-Y**) are collected and the player taps the unlocked **Grand Christmas Tree**:
1. **Stage 1:** The 5 golden stamps pop out of the top holder one by one and assemble to spell **M E R R Y**.
2. **Stage 2:** A glowing cursive italic *"Merry Christmas!"* wish appears with pixel confetti and an 8-bit holiday fanfare.
3. **Stage 3:** The gift box at the base of the tree bursts open with golden light rays to reveal the **Noel & Co. VIP Reward** (`CODE: MERRY25`) with a one-click copy button and a **Play Again** option.

---

## Controls

The game is designed for both **desktop** and **mobile/touch** play:

* **General:** Click or tap UI buttons, map buildings, cards, and bells.
* **Level 1 (Festive Bakery):** `←` / `→` or `A` / `D` keys, or on-screen **Move Left / Move Right** buttons.
* **Level 3 (Snowy Post Office):** `←` / `→` or `A` / `D` keys, or on-screen **Gold Mail / Burgundy Mail** buttons.
* **Level 4 (Carol Bell Tower):** `A`, `B`, `C`, `D` (or `1`–`4`) keys, or tap the bells directly.
* **Level 5 (Winter Lodge):** `Spacebar` or tap **Tie Ribbon**.

---

## Technical Architecture

Built to comply with strict lightweight campaign-game constraints:

* `index.html` — Semantic structure for all screens, HUD, modals, and the inline SVG brand logo.
* `style.css` — Responsive 16:9 retro viewport, Christmas Luxury palette, pixel-art button styles, and CSS keyframe animations.
* `script.js` — Game state management, HTML5 Canvas scene renderers, progressive map trail logic, all 5 mini-games, **Web Audio API** 8-bit sound synthesizer, and `localStorage` leaderboard.

### How to Run Locally
1. Place `index.html`, `style.css`, and `script.js` in the same folder.
2. Open `index.html` directly in any modern web browser—no build step or local server required.