const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const add = ([x, y, z], [a, b, c]) => [x + a, y + b, z + c];
const sub = ([x, y, z], [a, b, c]) => [x - a, y - b, z - c];
const scale = ([x, y, z], size) => [x * size, y * size, z * size];
const length = vector => Math.hypot(...vector);
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
const unit = vector => length(vector) > 1e-5 ? scale(vector, 1 / length(vector)) : null;
const midpoint = (first, second) => scale(add(first, second), .5);

function point(landmarks, index, aspect) {
  const source = landmarks?.[index];
  if (!source || !Number.isFinite(source.x) || !Number.isFinite(source.y) ||
    (source.visibility ?? 1) < .48 || (source.presence ?? 1) < .45) return null;
  return [(2 * source.x - 1) * aspect, 1 - 2 * source.y, -2 * (source.z ?? 0) * aspect];
}

function handBinding(category, frame, aspect) {
  const wrist = point(frame.hand, 0, aspect);
  const index = point(frame.hand, 5, aspect);
  const middle = point(frame.hand, 9, aspect);
  const pinky = point(frame.hand, 17, aspect);
  const base = point(frame.hand, 13, aspect);
  const tip = point(frame.hand, 14, aspect);
  if (!wrist || !middle || !index || !pinky || (category === 'ring' && (!base || !tip))) return [];

  const span = sub(pinky, index);
  let axis = category === 'ring' ? sub(tip, base) : sub(middle, wrist);
  if (category === 'bracelet') {
    const arms = [[13, 15], [14, 16]].map(([elbow, joint]) => [point(frame.pose, elbow, aspect), point(frame.pose, joint, aspect)])
      .filter(([elbow, joint]) => elbow && joint)
      .sort((first, second) => length(sub(first[1], wrist)) - length(sub(second[1], wrist)));
    if (arms.length && length(sub(arms[0][1], wrist)) < .27) axis = sub(wrist, arms[0][0]);
  }
  const z = unit(axis);
  const normal = z && unit(cross(z, span));
  if (!normal) return [];
  const y = normal[2] < 0 ? scale(normal, -1) : normal;
  const x = cross(y, z);
  const size = category === 'ring' ? length(sub(base, middle)) * .61 : length(span) * .72;
  const position = category === 'ring' ? add(base, scale(axis, .30)) : add(wrist, scale(z, -size * .24));
  return [{position: [position[0], position[1], 1], size: clamp(size, .022, .50), basis: [x, y, z]}];
}

function facePoints(frame, aspect) {
  const first = point(frame.face, 234, aspect);
  const second = point(frame.face, 454, aspect);
  const chin = point(frame.face, 152, aspect);
  const nose = point(frame.face, 1, aspect);
  if (!first || !second || !chin || !nose) return null;
  const [left, right] = first[0] < second[0] ? [first, second] : [second, first];
  const width = Math.hypot(right[0] - left[0], right[1] - left[1]);
  return width > .04 ? {left, right, chin, nose, width} : null;
}

function necklaceBinding(frame, aspect) {
  const face = facePoints(frame, aspect);
  const left = point(frame.pose, 11, aspect);
  const right = point(frame.pose, 12, aspect);
  if (!face && (!left || !right)) return [];
  if (!left || !right) {
    const {chin, width} = face;
    return [{position: [chin[0], chin[1] - width * .23, 0], size: width * 1.3}];
  }
  const center = midpoint(left, right);
  const horizontal = left[0] <= right[0] ? sub(right, left) : sub(left, right);
  const shoulderWidth = Math.hypot(horizontal[0], horizontal[1]);
  if (shoulderWidth < .05) return [];
  return [{
    position: [center[0], face ? (center[1] + face.chin[1]) * .5 : center[1] + shoulderWidth * .13, 0],
    size: shoulderWidth * .64,
    roll: clamp(Math.atan2(horizontal[1], horizontal[0]), -.40, .40),
    yaw: clamp(Math.atan2(horizontal[2], horizontal[0]), -.65, .65),
  }];
}

function earringBinding(frame, aspect) {
  const face = facePoints(frame, aspect);
  if (!face) return [];
  const {left, right, nose, width} = face;
  const turn = clamp((nose[0] - (left[0] + right[0]) / 2) / width, -.5, .5);
  const roll = clamp(Math.atan2(right[1] - left[1], right[0] - left[0]) * .27, -.3, .3);
  return [left, right].map((ear, index) => {
    const side = index === 0 ? -1 : 1;
    const far = side * turn > .29;
    return {
      position: [ear[0] + side * width * .02, ear[1] - width * .10, .5],
      size: width * .32 * (far ? .78 : 1),
      roll,
      yaw: turn,
      visible: !far,
    };
  });
}

function clothingBinding(frame, aspect) {
  const shoulders = [[11, 13, 15], [12, 14, 16]].map(arm =>
    arm.map(index => point(frame.pose, index, aspect))
  );
  if (shoulders.some(([shoulder]) => !shoulder)) return [];
  shoulders.sort((first, second) => first[0][0] - second[0][0]);
  const [left, right] = shoulders;
  const across = sub(right[0], left[0]);
  if (across[0] < .07) return [];
  const center = midpoint(left[0], right[0]);
  const size = clamp(Math.hypot(across[0], across[1]) / .92, .15, 3.5);
  const limbs = {};
  for (const [arm, side] of [[left, 'left'], [right, 'right']]) {
    const [shoulder, elbow, wrist] = arm;
    if (elbow) limbs[side + 'UpperArm'] = unit(sub(elbow, shoulder));
    if (elbow && wrist) limbs[side + 'Forearm'] = unit(sub(wrist, elbow));
  }
  return [{
    position: [center[0], center[1] - size * .25, -.10],
    size,
    roll: clamp(Math.atan2(across[1], across[0]), -.55, .55),
    yaw: clamp(-Math.atan2(across[2], across[0]), -.7, .7),
    limbs,
  }];
}

function lowerBody(frame, aspect, dress) {
  const legs = [[23,25,27],[24,26,28]].map(indices => indices.map(i=>point(frame.pose,i,aspect)));
  if (legs.some(([hip,knee]) => !hip || !knee)) return [];
  legs.sort((a,b)=>a[0][0]-b[0][0]);
  const center=midpoint(legs[0][0],legs[1][0]);
  const across=sub(legs[1][0],legs[0][0]);
  const width=Math.hypot(across[0],across[1]);
  if(width<.04) return [];
  const limbs={};
  for(const [index,side] of ['left','right'].entries()) {
    const [hip,knee,ankle]=legs[index];
    limbs[side+'Thigh']=unit(sub(knee,hip));
    if(ankle)limbs[side+'Shin']=unit(sub(ankle,knee));
  }
  let size=(length(sub(legs[0][1],legs[0][0]))+length(sub(legs[1][1],legs[1][0])))/1.9;
  if(dress) {
    const shoulders=[11,12].map(i=>point(frame.pose,i,aspect));
    if(shoulders.some(p=>!p))return [];
    const spine=sub(midpoint(...shoulders),center);
    limbs.bodice=unit(spine);
    size=(size+length(spine)/1.22)/2;
  }
  return [{position:[center[0],center[1],-.12],size:clamp(size,.08,3.5),
    roll:Math.atan2(across[1],across[0]),yaw:clamp(-Math.atan2(across[2],across[0]),-.9,.9),limbs}];
}

const adapters = {
  ring: handBinding,
  bracelet: handBinding,
  necklace: (_, frame, aspect) => necklaceBinding(frame, aspect),
  earrings: (_, frame, aspect) => earringBinding(frame, aspect),
  clothing: (_, frame, aspect) => clothingBinding(frame, aspect),
};

export function tryOnBindings(category, frame, aspect, garmentType) {
  if (!Number.isFinite(aspect) || aspect <= 0 || !Object.hasOwn(adapters, category)) return [];
  if (category === 'clothing' && ['bottoms','one-pieces'].includes(garmentType)) return lowerBody(frame,aspect,garmentType==='one-pieces');
  return adapters[category](category, frame, aspect);
}
