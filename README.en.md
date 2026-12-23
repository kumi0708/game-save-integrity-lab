[日本語](README.md) | **English**

# The Night the Save Went Dark — a lab for corrupted saves and error handling

One lit window is one bit, and a 16-floor tower is your save file. Break it with a dying battery, a kick or a cosmic ray, then see how **the same damage ends differently depending on who guards the gate**. A pixel art web app.

### ▶ [Play in your browser](https://kumi0708.github.io/game-save-integrity-lab/?lang=en)

[![A cosmic ray flips one bit, the tower is erased, then ECC repairs it](docs/images/demo.gif)](https://kumi0708.github.io/game-save-integrity-lab/?lang=en)

Nothing to install, and it runs on phones. Press the glowing buttons in turn to play through the sequence above.

| [Tower of lights](#1-a-bit-is-a-window) | [Inside a window](#2-0-and-1-are-two-valleys) | [Orbit](#6-orbit-ecc-plus-a-patrol) |
| :---: | :---: | :---: |
| ![Tower](docs/images/ray-en.png) | ![Inside a window](docs/images/cell-strike.png) | ![Satellite](docs/images/orbit-scrub.png) |
| Break it, then let the guard check it | Play with the physics of one bit | Protect data from radiation |

## Contents

1. [A bit is a window](#1-a-bit-is-a-window)
2. [0 and 1 are two valleys](#2-0-and-1-are-two-valleys)
3. [Each cause breaks differently](#3-each-cause-breaks-differently)
4. [Checksum: notices, cannot repair](#4-checksum-notices-cannot-repair)
5. [ECC: finding the broken bit](#5-ecc-finding-the-broken-bit)
6. [Orbit: ECC plus a patrol](#6-orbit-ecc-plus-a-patrol)
7. [Eight endings](#7-eight-endings)
8. [Drawing the night](#8-drawing-the-night)
9. [How the app is built](#9-how-the-app-is-built)

## 1. A bit is a window

![The tower after it has been erased](docs/images/screen-en.png)

Each floor is one byte and its eight windows are eight bits. From the top come the name, level, HP and gold; the bottom floor holds the sum used for checking. The status panel is decoded from the windows every time, so clicking a single window changes the hero.

The moon is the coin battery inside the cartridge. As its voltage drops, the moon and the windows dim.

Code: [`encode` / `decode` / `Book`](js/core.js)

## 2. 0 and 1 are two valleys

![Two inverters, and the valleys at three voltages](docs/images/sram-cell-en.svg)

An SRAM bit is held by two inverters, each outputting the opposite of the other. With `x` as the difference between their voltages, the motion is:

```js
const cellForce = (x, V) => V * Math.tanh(G * x / 2) - x;   // two valleys exist only if V is high enough
```

The landscape in the app is the integral of this formula.

| Weak particle: stays put | Strong particle: flips to 0 | Low voltage: the hill is gone |
| :---: | :---: | :---: |
| ![Weak particle](docs/images/cell-strike.png) | ![Flip](docs/images/cell-flip.png) | ![One valley](docs/images/cell-low.png) |

A passing particle creates electrons and holes, and their charge pushes the ball. Nothing is damaged; only the value changes. At lower voltage the hill is lower, so less charge is enough.

Code: [`cellForce` / `cellEnergy` / `Cell`](js/core.js)

## 3. Each cause breaks differently

![Damage patterns of battery, contact and cosmic ray](docs/images/damage-en.svg)

| Weak battery | A kick during a write |
| :---: | :---: |
| ![Windows fall at random](docs/images/battery.png) | ![One column stuck on](docs/images/kick.png) |

- **Battery**: every window has its own minimum voltage. The weakest fall first, and restoring the voltage does not bring them back.
- **Kick**: a contact lifts in the middle of a write, leaving one data line stuck at 1.
- **Cosmic ray**: exactly one window flips.

![Voltage against broken windows](docs/images/battery-curve-en.svg)

Code: [`sag` / `shock` / `flip`](js/core.js)

## 4. Checksum: notices, cannot repair

![Checking by addition](docs/images/checksum-en.svg)

The knight adds up 15 floors and compares the result with the bottom floor. If they differ, every floor is overwritten with 0.

| Adding floor by floor | Erasing from the top | Gone |
| :---: | :---: | :---: |
| ![Checking](docs/images/sum-en.png) | ![Erasing](docs/images/erasing.png) | ![Dark tower](docs/images/erased-en.png) |

Only one of 128 windows was broken. The guard put out the rest. The neighbouring towers, save files 2 and 3, are untouched.

Addition has a weak spot: two changes that cancel out leave the sum unchanged.

![Two cancelling bits go unnoticed](docs/images/slipped.png)

Code: [`checksum` / `inspect`](js/core.js)

## 5. ECC: finding the broken bit

![Four check groups point at position 12](docs/images/ecc-en.svg)

An error-correcting code adds five check bits to the eight bits of each floor. They are the green tower. The scheme is SECDED, a Hamming code plus an overall parity bit: it **corrects any single-bit error and detects any double-bit error**.

| Finds the same damage | Repairs it and carries on |
| :---: | :---: |
| ![Crosshair on the damage](docs/images/fix-en.png) | ![Repaired tower](docs/images/healed-en.png) |

![Three endings from the same damage](docs/images/same-damage-en.svg)

The tests try every one-bit and two-bit error for all 256 values.

Code: [`eccBits` / `eccDecode`](js/core.js)

## 6. Orbit: ECC plus a patrol

When an energetic particle flips a stored value, it is called a single event upset (SEU). ECC can repair only one error per row, so a patrol has to repair each row before a second hit lands. This is known as scrubbing.

| No protection | ECC only | ECC + patrol |
| :---: | :---: | :---: |
| ![None](docs/images/orbit-none.png) | ![ECC](docs/images/orbit-ecc.png) | ![Patrol](docs/images/orbit-scrub.png) |

Red rows can no longer be read.

![Readable data over time](docs/images/orbit-curve-en.svg)

Code: [`Orbit`](js/core.js)

## 7. Eight endings

Endings are not scripted. The guard really checks 128 windows (208 with ECC). Open "Endings" in the app to replay any of them.

| | | |
| :---: | :---: | :---: |
| ![](docs/images/safe.png)<br>**Safe return**<br>No damage × checksum | ![](docs/images/warped.png)<br>**Warped hero**<br>Cosmic ray × nobody | ![](docs/images/erased-en.png)<br>**The lost save**<br>Cosmic ray × checksum |
| ![](docs/images/slipped.png)<br>**Slipped through**<br>Two cancelling bits × checksum | ![](docs/images/healed-en.png)<br>**Repaired**<br>Cosmic ray × ECC | ![](docs/images/column.png)<br>**A whole column**<br>Kick × ECC |
| ![](docs/images/refused.png)<br>**The closed book**<br>Dead battery × ECC | ![](docs/images/misfix.png)<br>**Repaired, or not**<br>Three bits on a floor × ECC | |

Data getting corrupted is one problem. What you do with corrupted data is another.

## 8. Drawing the night

![Rendering pipeline](docs/images/render-en.svg)

There are no image assets. Code draws the towers, moon and characters, and WebGL2 shaders turn them into a night scene.

| Albedo | Emission | Final |
| :---: | :---: | :---: |
| ![Daylight colours](docs/images/layer-base.png) | ![Only windows and moon](docs/images/layer-glow.png) | ![Night scene](docs/images/layer-final.png) |

The walls are lit by a blurred copy of the windows, so they darken by themselves as the windows go out. The lake is a reflection shifted row by row, the aurora and clouds are noise, and 4×4 dithering blends the colour steps.

Code: [`gl.js`](js/gl.js), [`art.js`](js/art.js)

## 9. How the app is built

![Architecture](docs/images/architecture-en.svg)

Plain HTML, CSS and JavaScript modules, with no libraries and no build step. The only external resource is the DotGothic16 font. `core.js` reaches a verdict instantly, then `main.js` acts it out step by step.

| File | Role |
| --- | --- |
| [js/core.js](js/core.js) | Save data, damage, checksum, ECC, circuit, satellite |
| [js/world.js](js/world.js) | The three scenes and their motion |
| [js/gl.js](js/gl.js) | Shaders for light, sky, water and rain |
| [js/art.js](js/art.js) | Pixel art for towers, moon, satellite and characters |
| [js/main.js](js/main.js) | Input and sequencing |
| [js/sound.js](js/sound.js) | Sound effects from square waves, triangle waves and noise |
| [js/i18n.js](js/i18n.js) | Japanese and English text |
| [tests/core.test.mjs](tests/core.test.mjs) | Automated tests |
| [scripts/](scripts) | README diagrams, screenshots, GIF and end-to-end checks |

<img src="docs/images/mobile.png" width="280" alt="The app on a phone">

On phones the tower stays pinned at the top while you operate it below. With "reduce motion" enabled in the OS, shaking and flashes are toned down.

## Run it locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. The tests need Node.js.

```bash
npm test
```

## How it differs from reality

Some things are simplified or exaggerated to make the mechanism visible.

- The data layout and the simple sum are this app's own. It does not reproduce any particular game's program.
- "Overwrite with 0 on mismatch" is inspired by behaviour attributed to the Super Famicom version of Dragon Quest V. I have not been able to confirm it with a primary source.
- The voltage spread between windows, particle strength and radiation rate are larger than in reality.
- Dropping an unplugged cartridge does not necessarily erase its data.

References: [SRAM data retention voltage (UC Berkeley)](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2007/EECS-2007-74.html), [Scrubbing (NASA NEPP)](https://nepp.nasa.gov/files/24438/Berg_SEE-MAPLD2013_Scrubbing.pdf)

## About

An unofficial learning project. All characters, pixel art and sounds are original. It is not affiliated with any game's rights holders.

Licensed under [MIT](LICENSE).
