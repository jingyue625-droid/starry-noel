import {FilesetResolver, HandLandmarker} from '../vendor/hands/vision_bundle.mjs';

export async function loadModel() {
  const root = new URL('../vendor/hands/',import.meta.url).href;
  const fileset = await FilesetResolver.forVisionTasks(root+'wasm', true);
  if (typeof document !== 'undefined') {
    // The browser-thread loader in 1.4.0 injects a classic script. Import the
    // ES module ourselves so both backends share exactly one Wasm binary.
    const {default:factory} = await import(fileset.wasmLoaderPath);
    globalThis.ModuleFactory = factory;
    fileset.wasmLoaderPath = '';
  }
  return HandLandmarker.createFromOptions(fileset,{
    baseOptions:{modelAssetPath:root+'hand_landmarker.task',delegate:'CPU'},
    runningMode:'VIDEO', numHands:2,
    minHandDetectionConfidence:0.48,
    minHandPresenceConfidence:0.46, minTrackingConfidence:0.48
  });
}
