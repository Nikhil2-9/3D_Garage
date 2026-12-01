# Vanta — 3D garage demo

A fictional private garage: scroll past seven concept cars, click one, the scissor
doors lift, keep scrolling to sit inside. Every car is generated in code
(`src/three/car/buildCar.ts`) — no model files.

## Run

```bash
npm install
npm run dev       # http://localhost:3400
npm run build     # static site in dist/
npm run preview   # http://localhost:4400 (production build)
```

## Deploy (Hostinger)

Upload the contents of `dist/` into `public_html` (or any sub-folder — paths are
relative). No server code is needed. The viewing form is a demo and sends nothing;
wire it to a small PHP endpoint for a real client.

## Where things live

| File | What |
|---|---|
| `src/content/cars.ts` | The 7 cars: names, paint, interior, specs (demo), shape parameters |
| `src/three/car/buildCar.ts` | Procedural body, doors, canopy, wheels, lights |
| `src/three/layout.ts` | Bay positions and every camera pose / interior path |
| `src/three/Garage.tsx` | Room, turntables, plaques, entrance shutter |
| `src/ui/*` | HTML overlay: cards, interior panels, form, preloader |

## Swapping in a real car model later

Each car in `cars.ts` has an optional `glb` field reserved for this. The model
needs its doors as separate nodes named `door_left` and `door_right`, with their
origin at the hinge. Loading it (in place of the procedural body) is not wired up
yet — that is the next step when a model is chosen.

## Performance notes

One canvas; frames render only while something moves; the 3D chunk loads after
first paint; resolution caps at 1.5× and drops automatically if frames run slow;
no shadows or post-processing. Browsers without WebGL 2 get an HTML list.
