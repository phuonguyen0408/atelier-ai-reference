const root = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const weights = 'https://storage.googleapis.com/mediapipe-models/';
const definitions = {
  hand: ['HandLandmarker', 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', {numHands: 2}],
  face: ['FaceLandmarker', 'face_landmarker/face_landmarker/float16/1/face_landmarker.task', {numFaces: 1}],
  pose: ['PoseLandmarker', 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', {numPoses: 1}],
};
const periods = {hand: 40, face: 72, pose: 95};

let vision;
function resolvers() {
  vision ??= import(root + '/vision_bundle.mjs').then(async sdk => ({
    sdk,
    files: await sdk.FilesetResolver.forVisionTasks(root + '/wasm'),
  })).catch(error => {
    vision = undefined;
    throw error;
  });
  return vision;
}

async function load(kind) {
  const [task, model, options] = definitions[kind];
  const {sdk, files} = await resolvers();
  const baseOptions = {modelAssetPath: weights + model};
  try {
    return await sdk[task].createFromOptions(files, {runningMode: 'VIDEO', baseOptions: {...baseOptions, delegate: 'GPU'}, ...options});
  } catch {
    return sdk[task].createFromOptions(files, {runningMode: 'VIDEO', baseOptions: {...baseOptions, delegate: 'CPU'}, ...options});
  }
}

function trackingNeeds(products, gestures) {
  const needed = new Set();
  if (gestures) needed.add('hand');
  for (const product of products) {
    if (product.category === 'ring' || product.category === 'bracelet') needed.add('hand');
    if (product.category === 'earrings' || product.category === 'necklace') needed.add('face');
    if (['necklace', 'bracelet', 'clothing'].includes(product.category)) needed.add('pose');
  }
  return needed;
}

function firstHand(hands, landmarkList, preferred) {
  if (!landmarkList?.length) return -1;
  const index = preferred ? hands?.findIndex(choices => choices[0]?.categoryName === preferred) : -1;
  return index >= 0 ? index : 0;
}

export class TrackingSession {
  constructor(onIssue) {
    this.onIssue = onIssue;
    this.slots = new Map();
    this.closed = false;
  }

  ensure(kind) {
    if (this.slots.has(kind) || this.closed) return;
    const slot = {time: -Infinity};
    this.slots.set(kind, slot);
    load(kind).then(task => {
      if (this.closed) task.close();
      else slot.task = task;
    }).catch(() => {
      if (!this.closed) this.onIssue(kind);
    });
  }

  read(video, products, gestures, now, preferred) {
    const active = trackingNeeds(products, gestures);
    const data = {};
    for (const kind of active) {
      this.ensure(kind);
      const slot = this.slots.get(kind);
      if (!slot?.task) continue;
      if (now - slot.time >= periods[kind]) {
        slot.time = now;
        slot.result = slot.task.detectForVideo(video, now);
      }
      data[kind] = slot.result;
    }
    const hands = data.hand?.handedness ?? data.hand?.handednesses;
    const landmarks = data.hand?.landmarks;
    const index = firstHand(hands, landmarks, preferred);
    return {
      hand: landmarks?.[index],
      handWorld: data.hand?.worldLandmarks?.[index],
      gestureHand: landmarks?.length > 1 ? landmarks[1 - index] : landmarks?.[index],
      gestureWorld: landmarks?.length > 1 ? data.hand?.worldLandmarks?.[1 - index] : data.hand?.worldLandmarks?.[index],
      handedness: hands?.[index]?.[0]?.categoryName,
      face: data.face?.faceLandmarks?.[0],
      pose: data.pose?.landmarks?.[0],
    };
  }

  close() {
    this.closed = true;
    for (const {task} of this.slots.values()) task?.close();
    this.slots.clear();
  }
}
