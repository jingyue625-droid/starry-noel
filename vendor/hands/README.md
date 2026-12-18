# Hand tracking for SnowWish

This directory contains the offline model, JS loader, and a single ES-module Wasm backend. No package manager or internet connection is needed at runtime.

## Sources

- [MediaPipe Tasks Vision 1.4.0](https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-1.4.0.tgz) from Google. The [Apache 2.0 license](LICENSE) and [notices](NOTICE) are from the package. The package was checked against its registry SHA-512 integrity before extraction.
- [Google Hand Landmarker, float16, v1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) for the [official Web API](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js). The model was not modified.

## Offline modification

On 2026-12-15 SnowWish disabled performance telemetry in the vendored 1.4.0 JS bundle. The standard distribution creates an optional statistics client on task creation. The local build adds a header and changes the single task logger initializer below. The detector, weights, Wasm and gesture predictions are unaffected.

```diff
-e=e.runningMode??"";var r=t.h.Aa();t.m=new Th(t.D(),e,r)
+t.m=void 0
```

A replacement dependency must be checked again for outbound requests, including on closing a model. For manual testing, check camera permission, shutdown and network requests in your browser.

## SHA-256

```text
17897aaa970254b67480e15e574a07eefff881b837e64e686e0b09ccd1db80e6  vision_bundle.mjs (upstream)
af69efc1016c1a877f650b388274e994d4c4c69b3e043bb70e3fe19560498b98  vision_bundle.mjs (offline)
046d9379701c7dfe637daa64abfa9a7202b5600ce1ea59a8fed86a57bb7a35e7  wasm/vision_wasm_module_internal.js
14066d89e6339d0a5957754adb33f95e2e8b68a1276183d77dc7125e360cf48f  wasm/vision_wasm_module_internal.wasm
fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1  hand_landmarker.task
```
