const actions = {Open_Palm: 'next', Victory: 'prev', Thumb_Up: 'capture', Pinch: 'select'};

export class GestureGate {
  constructor(hold = 700, cooldown = 1300) {
    this.hold = hold;
    this.cooldown = cooldown;
    this.last = '';
    this.since = 0;
    this.fired = false;
    this.lastFire = -Infinity;
  }

  update(name, score, time) {
    const key = score >= .75 && Object.hasOwn(actions, name) ? name : '';
    if (!key) {
      this.last = '';
      this.fired = false;
      return null;
    }
    if (this.fired) return null;
    if (key !== this.last) {
      this.last = key;
      this.since = time;
    }
    if (time - this.since < this.hold) return null;
    return this.trigger(actions[key], time);
  }

  trigger(action, time) {
    if (this.fired || time - this.lastFire < this.cooldown) return null;
    this.fired = true;
    this.lastFire = time;
    return action;
  }
}

function vector(a, b) {
  if (!a || !b) return null;
  return [b.x - a.x, b.y - a.y, (b.z ?? 0) - (a.z ?? 0)];
}

function distance(a, b) {
  const difference = vector(a, b);
  return difference ? Math.hypot(...difference) : Infinity;
}

function straight(first, joint, last, cosine) {
  const a = vector(first, joint);
  const b = vector(joint, last);
  if (!a || !b) return false;
  const scale = Math.hypot(...a) * Math.hypot(...b);
  return scale > 1e-9 && a.reduce((sum, v, index) => sum + v * b[index], 0) / scale > cosine;
}

function finger(points, base) {
  return straight(points[base], points[base + 1], points[base + 2], .75) &&
    straight(points[base + 1], points[base + 2], points[base + 3], .60);
}

export function handGesture(image, world = image) {
  if (!image || image.length < 21 || !world || world.length < 21) return '';
  const palm = distance(world[0], world[9]);
  if (!Number.isFinite(palm) || palm < 1e-5) return '';
  const [index, middle, ring, pinky] = [5, 9, 13, 17].map(joint => finger(world, joint));
  const thumb = straight(world[1], world[2], world[3], .55) &&
    straight(world[2], world[3], world[4], .65);
  if (!middle && !ring && !pinky && distance(world[4], world[8]) / palm < .25) return 'Pinch';
  if (index && middle && ring && pinky && thumb && distance(world[4], world[8]) > palm * .45) return 'Open_Palm';
  if (index && middle && !ring && !pinky && distance(world[8], world[12]) > palm * .25) return 'Victory';
  if (!index && !middle && !ring && !pinky && thumb && image[2].y - image[4].y > Math.abs(image[2].x - image[4].x) * 1.15) return 'Thumb_Up';
  if (index && !middle && !ring && !pinky) return 'Pointing';
  if (!index && !middle && !ring && !pinky) return 'Closed_Fist';
  return '';
}

export class GestureControls {
  constructor() {
    this.gate = new GestureGate();
    this.armed = false;
    this.pose = '';
    this.since = 0;
    this.trajectory = [];
  }

  update(pose, time, hand) {
    if (pose !== this.pose) {
      this.since = time;
      this.pose = pose;
      this.trajectory = [];
    }
    const elapsed = time - this.since;
    if (pose === 'Closed_Fist') {
      this.gate.update('', 0, time);
      if (elapsed >= this.gate.hold) this.armed = false;
      return null;
    }
    if (pose !== 'Open_Palm') return this.gate.update(this.armed ? pose : '', 1, time);
    if (!this.armed) {
      this.gate.update('', 0, time);
      if (elapsed >= this.gate.hold) this.armed = true;
      return null;
    }
    if (!hand) return null;
    this.trajectory = this.trajectory.filter(point => time - point.time <= 310);
    this.trajectory.push({...hand, time});
    const first = this.trajectory[0];
    const horizontal = hand.x - first.x;
    const vertical = hand.y - first.y;
    if (elapsed < this.gate.hold || time - first.time < 75 || Math.abs(horizontal) < .18 ||
      Math.abs(vertical) > Math.abs(horizontal) * .55) return null;
    return this.gate.trigger(horizontal > 0 ? 'next' : 'prev', time);
  }
}

export function pointerCoordinates(landmark, stageWidth, stageHeight, frameWidth, frameHeight, mirrored) {
  if (!landmark || !frameWidth || !frameHeight) return null;
  const scale = Math.min(stageWidth / frameWidth, stageHeight / frameHeight);
  const width = frameWidth * scale;
  const height = frameHeight * scale;
  return {
    x: (stageWidth - width) / 2 + width * (mirrored ? 1 - landmark.x : landmark.x),
    y: (stageHeight - height) / 2 + height * landmark.y,
  };
}
