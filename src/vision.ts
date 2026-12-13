// Keep the two runtime variants in sync with the installed MediaPipe package.
// Only the selected binary and loader are fetched, after webcam permission.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import simdJS from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import simdWasm from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import scalarJS from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url'
import scalarWasm from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url'

export { HandLandmarker }
async function fileset() {
  return (await FilesetResolver.isSimdSupported())
    ? { wasmLoaderPath: simdJS, wasmBinaryPath: simdWasm }
    : { wasmLoaderPath: scalarJS, wasmBinaryPath: scalarWasm }
}

// Emscripten sends TFLite's informational startup line to stderr. Set the
// module's own log sink before it loads. Keep actual diagnostics as errors.
export async function createDetector() {
  const vision = await fileset()
  const host = globalThis as typeof globalThis & { Module?: { printErr: (line: string) => void } }
  const config = {
    printErr(line: string) {
      if (line.startsWith('INFO:')) console.info(line)
      else console.error(line)
    },
  }
  host.Module = config
  try {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}hand_landmarker.task`, delegate: 'CPU' },
      numHands: 2,
      runningMode: 'VIDEO',
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.52,
    })
  } finally {
    if (host.Module === config) delete host.Module
  }
}
