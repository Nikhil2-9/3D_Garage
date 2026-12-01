<p align="center">
  <img src="docs/banner.svg" alt="VANTA: a 3D garage. A car drives onto a lit turntable." width="100%">
</p>

<p align="center">
  <b>A private garage you can scroll through.</b><br>
  Seven concept supercars on brass turntables. Click one, the doors lift, keep scrolling and you're sitting inside.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black&labelColor=0d0b08" alt="React 19">
  <img src="https://img.shields.io/badge/Three.js-r187-ffffff?style=for-the-badge&logo=threedotjs&logoColor=white&labelColor=0d0b08" alt="Three.js">
  <img src="https://img.shields.io/badge/React_Three_Fiber-9-c9a24f?style=for-the-badge&labelColor=0d0b08" alt="React Three Fiber">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white&labelColor=0d0b08" alt="Vite">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white&labelColor=0d0b08" alt="TypeScript">
  <img src="https://img.shields.io/badge/Tailwind-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white&labelColor=0d0b08" alt="Tailwind CSS v4">
</p>

---

## The story

It started at midnight, after one too many Instagram reels of websites that animate on every scroll.
The question was simple: **could a whole luxury car garage be built in the browser, with no 3D model files at all?**

A few hours later: seven cars, a dark showroom with brass light strips, scissor doors that open, and a camera
that walks you from the garage floor into the driver's seat. Every car body, wheel, door and dashboard is
generated in code.

<p align="center">
  <img src="docs/collection.gif" alt="Scrolling through the garage: each car rotates into the spotlight with its name and specs" width="100%">
</p>

<p align="center"><i>Scroll and the camera moves bay to bay. Every car gets its own spotlight, plaque and specs.</i></p>

<p align="center">
  <img src="docs/door-and-cabin.gif" alt="Opening a car: the scissor doors lift and the camera moves into the cabin" width="100%">
</p>

<p align="center"><i>Click a car: the doors swing up and the camera climbs in. Keep scrolling for the cabin and the details.</i></p>

<sub>Full screen recording: <a href="Recording%202026-12-01%20103842.mp4">Recording 2026-12-01 103842.mp4</a></sub>

---

## What it does

| | |
|---|---|
| 🏁 **Scroll-driven showroom** | The page scroll *is* the camera. Each scroll stop glides to the next bay, with damped, eased motion. |
| 🚪 **Doors that open** | Click a car (or *Open the door*) and its scissor doors lift on their hinges. |
| 🪑 **Step inside** | Keep scrolling into the cabin: steering wheel, a single round dial, a live screen, brass toggles. |
| 🛠 **Zero model files** | Bodies are lofted from cross-sections in `buildCar.ts`: nose, cabin, tail and doors are all parameters. |
| 🔗 **Deep links** | Every car has its own URL (`#/car/nocturne`). Back button and <kbd>Esc</kbd> return to the garage. |
| ⚡ **Built to stay smooth** | One canvas, frames only render while something moves, the 3D loads after first paint, resolution adapts. |
| ♿ **Works without motion** | `prefers-reduced-motion` snaps the camera instead of flying it. No WebGL 2? You get a clean HTML list. |

---

## The collection

<p align="center">
  <img src="docs/lineup.svg" alt="The seven cars rolling past" width="100%">
</p>

| # | Car | Paint | Layout | Tagline |
|:-:|---|---|---|---|
| I | **Solenne** | Champagne | Front-mid V12 | *A long road, taken slowly.* |
| II | **Corvine** | Oxblood | Mid-engine V10 | *A wedge cut from one idea.* |
| III | **Halberd** | Racing green | Twin-turbo V8 | *Built for the last corner.* |
| IV | **Ivoire** | Pearl ivory | Quad-motor electric | *Silent, and all the faster for it.* |
| V | **Nocturne** | Midnight blue | Longtail V12 | *A longtail, made for the night.* |
| VI | **Ferrous** | Satin graphite | Hybrid V8 | *Satin steel, warm hands.* |
| VII | **Calder** | Copper | Flat-six | *Small, sharp, and honest.* |

<sub>All seven are fictional concept cars, and their specs are made up for the demo.</sub>

<table>
  <tr>
    <td width="50%"><img src="docs/doors.jpg" alt="Calder with its scissor doors open"></td>
    <td width="50%"><img src="docs/cabin.jpg" alt="Inside the cabin: dial, screen and steering wheel"></td>
  </tr>
  <tr>
    <td align="center"><i>Doors up</i></td>
    <td align="center"><i>One dial, one wheel</i></td>
  </tr>
</table>

---

## How it works

```
scroll position ──► scroll stop (0…n) ──► camera pose (position + target + fov)
                                              │  damped lerp, eased dwell
                                              ▼
            React Three Fiber scene  ◄── store (mode: garage | car, door, interior step)
                 │
                 ├─ Garage.tsx      room, brass strips, turntables, plaques, entrance shutter
                 ├─ Car.tsx         buildCar(shape) → body, doors, canopy, wheels, lights
                 └─ Interior.tsx    dash, dial, screen, seats, toggles
```

- **Cars from cross-sections.** `buildCar(shape)` lofts a body from a handful of profile curves, then splits
  the mesh into doors, cabin and body panels so the doors can hinge on their own.
- **Camera from scroll.** Every section is a full-screen scroll stop. The scroll position becomes a stop index,
  the index becomes a camera pose, and the camera follows that pose with frame-rate-independent damping.
- **Render on demand.** The canvas uses `frameloop="demand"`, so nothing is drawn while you're reading.
- **Plain HTML on top.** Names, specs and buttons are real HTML over the canvas, so text stays crisp and accessible.

---

## Run it

```bash
git clone https://github.com/Nikhil2-9/3D_Garage.git
cd 3D_Garage
npm install
npm run dev       # http://localhost:3400
```

```bash
npm run build     # static site in dist/
npm run preview   # http://localhost:4400 (production build)
```

Works on integrated graphics. Needs a browser with WebGL 2 (any recent Chrome, Edge, Firefox or Safari).

## Deploy

It's a static site. Upload the contents of `dist/` to any host (Hostinger, Netlify, Vercel, GitHub Pages).
Asset paths are relative, so it also works from a sub-folder.

## Project structure

| Path | What's inside |
|---|---|
| `src/content/cars.ts` | The seven cars: names, paint, interior, specs, shape parameters |
| `src/three/car/buildCar.ts` | Procedural body, doors, canopy, wheels, lights |
| `src/three/layout.ts` | Bay positions and every camera pose and interior path |
| `src/three/Garage.tsx` | Room, turntables, plaques, entrance shutter |
| `src/three/CameraRig.tsx` | Scroll → camera |
| `src/ui/*` | HTML overlay: cards, interior panels, viewing form, preloader |

## What's next

- [ ] Load real `.glb` car models (each car already has a reserved `glb` field; doors as `door_left` / `door_right`)
- [ ] Engine sound on door open
- [ ] Paint configurator
- [ ] Hook the viewing form up to a backend

---

<p align="center">
  Built at midnight by <a href="https://github.com/Nikhil2-9"><b>@Nikhil2-9</b></a> · If you liked the ride, leave a ⭐
</p>
