import { FilesetResolver, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/vision_bundle.mjs';
let detector;
self.onmessage = async ({data:m}) => {
  try{
    if(m.type === 'init'){
      const f = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm');
      detector = await HandLandmarker.createFromOptions(f, {
        baseOptions:{ modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate:'CPU' },
        runningMode:'VIDEO', numHands:1,
        minHandDetectionConfidence:0.56, minHandPresenceConfidence:0.56, minTrackingConfidence:0.52
      });
      postMessage({type:'ready'});
    } else if(m.type === 'frame'){
      const started = performance.now();
      try{
        const r = detector.detectForVideo(m.bitmap, m.t);
        postMessage({type:'result', t:m.t, landmarks:r.landmarks, world:r.worldLandmarks, handedness:r.handedness, ms:performance.now()-started});
      } finally { m.bitmap.close(); }
    }
  } catch(e){ postMessage({type:'error', message:String(e)}); }
};
