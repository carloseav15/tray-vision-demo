# Tray check

A browser prototype that shows two live cameras, finds objects on a tray and asks a person to settle doubtful results. It uses household objects and is not a medical device.

![The app checks three objects, asks about a doubtful cup, and notices when the spoon is taken away](docs/demo.gif)

The cameras in this recording are drawings, so nobody's home is on screen. The boxes, scores and gestures are real output from the models. [Watch it as a video](docs/demo.mp4).

## Run

```bash
npm install
npm run dev
```

Open the address it prints in Safari or Chrome on the same computer. Browsers only allow cameras on `localhost` or HTTPS. An iPhone near a Mac with the same Apple Account can appear as a camera.

## How it works

- **Video:** each pane owns its stream and counts the frames the browser paints.
- **Detection:** each model runs in its own Web Worker, so inference does not block the page. A new frame is sent only when the worker is free, at most ten times a second.
- **Operator:** when an object is doubtful, or stays missing for two seconds, a panel below the operator's video asks about it. The hand is drawn over the video when the model sees it. Holding a thumbs up or down for one second answers without touching the screen. The hand must come down before the next answer. The checklist buttons do the same.
- **Checklist:** `lib/tray.ts` decides from the last ten results. Objects that flicker or score low go to review, and the operator's decision always wins.
- **Privacy:** video stays in the browser. Nothing is recorded or uploaded.

The object detector (EfficientDet-Lite0) and the gesture recognizer are pretrained models from Google MediaPipe. The browser loads them from Google's servers, so the first start needs internet access. I did not train them.

On an Apple M4 with two simulated 1280 × 720 cameras, both videos ran at about 30 frames per second while the models took about 50 ms (objects) and 20 ms (hand) per frame.

I set the goal, tested it with an iPhone and a MacBook camera, and directed the changes. Claude Code wrote most of the code.

## Limits

- It recognizes six everyday objects: scissors, spoon, fork, knife, cup and bottle.
- It checks whether an object is there, not how many there are.
- A manual decision stays until you undo it or press **New tray**. The exception is an object marked missing that the model then sees clearly.

## Checks

`npm test`, `npm run lint`, `npm run typecheck` and `npm run build`.
