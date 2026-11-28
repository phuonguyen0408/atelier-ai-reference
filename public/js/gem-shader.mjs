// Optical model for Atelier's small convex zirconia. Each plane is obtained
// from the attached mesh. This is a fixed-depth studio approximation.
const vertexSource = `
varying vec3 localPoint;
void main() {
  localPoint = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

function fragmentSource(count) {
  return `
varying vec3 localPoint;
uniform vec4 facets[${count}];
uniform vec3 eyeDirection;
uniform mat3 worldBasis;

bool clipStone(vec3 start, vec3 direction, out float entry, out float exitDistance, out vec3 entryNormal, out vec3 exitNormal) {
  entry = -1e5;
  exitDistance = 1e5;
  entryNormal = vec3(0.0,0.0,1.0);
  exitNormal = vec3(0.0,0.0,1.0);
  for (int index = 0; index < ${count}; ++index) {
    vec3 normal = facets[index].xyz;
    float offset = facets[index].w - dot(start, normal);
    float speed = dot(direction, normal);
    if (abs(speed) < 0.00001) {
      if (offset < 0.0) return false;
    } else {
      float t = offset / speed;
      if (speed > 0.0 && t < exitDistance) {
        exitDistance = t;
        exitNormal = normal;
      } else if (speed < 0.0 && t > entry) {
        entry = t;
        entryNormal = normal;
      }
    }
  }
  return exitDistance >= max(0.0, entry);
}

float studio(vec3 lightRay) {
  vec3 direction = normalize(worldBasis * lightRay);
  float panel = pow(max(0.0, dot(direction, normalize(vec3(-.7, .6, .3)))), 22.0);
  float strip = pow(max(0.0, dot(direction, normalize(vec3(.4, .55, .85)))), 45.0);
  float fill = max(0.0, direction.y) * .45 + abs(direction.x) * .12;
  return .13 + fill + panel * 2.8 + strip * 4.9;
}

float opticalPath(vec3 start, vec3 incoming, float index) {
  float entry, leave;
  vec3 front, back;
  if (!clipStone(start, incoming, entry, leave, front, back)) return studio(incoming);
  vec3 point = start + incoming * entry;
  vec3 entranceNormal = front;
  vec3 direction = refract(incoming, front, 1.0 / index);
  float reflected = studio(reflect(incoming, front));
  float refracted = studio(direction);
  for (int bounce = 0; bounce < 3; ++bounce) {
    vec3 inside = point + direction * .0002;
    if (!clipStone(inside, direction, entry, leave, front, back)) break;
    point = inside + direction * leave;
    vec3 outputRay = refract(direction, -back, index);
    if (dot(outputRay, outputRay) > 0.01) {
      refracted = studio(outputRay);
      break;
    }
    direction = reflect(direction, back);
    refracted = studio(direction) * .68;
  }
  float base = (index - 1.0) / (index + 1.0);
  float fresnel = base * base + (1.0 - base * base) * pow(1.0 - clamp(dot(-incoming, entranceNormal), 0.0, 1.0), 5.0);
  return mix(refracted, reflected, fresnel);
}

void main() {
  vec3 direction = normalize(eyeDirection);
  vec3 origin = localPoint - direction;
  vec3 color = vec3(opticalPath(origin, direction, 2.12), opticalPath(origin, direction, 2.16), opticalPath(origin, direction, 2.20));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
}

export function attachGemstone(THREE, mesh) {
  const xyz = mesh.geometry.getAttribute('position');
  const normals = mesh.geometry.getAttribute('normal');
  const faces = mesh.geometry.index;
  if (!xyz || !normals) return null;
  const planes = [];
  const n = new THREE.Vector3();
  const p = new THREE.Vector3();
  const count = faces?.count ?? xyz.count;
  for (let index = 0; index < count; index += 3) {
    const vertex = faces ? faces.getX(index) : index;
    n.fromBufferAttribute(normals, vertex).normalize();
    p.fromBufferAttribute(xyz, vertex);
    const offset = n.dot(p);
    if (!planes.some(plane => Math.abs(plane.w - offset) < 1e-5 &&
      Math.abs(plane.x - n.x) + Math.abs(plane.y - n.y) + Math.abs(plane.z - n.z) < 1e-5)) {
      planes.push(new THREE.Vector4(n.x, n.y, n.z, offset));
    }
  }
  if (planes.length < 4 || planes.length > 24) return null;
  const material = new THREE.ShaderMaterial({
    vertexShader: vertexSource,
    fragmentShader: fragmentSource(planes.length),
    uniforms: {
      facets: {value: planes},
      eyeDirection: {value: new THREE.Vector3()},
      worldBasis: {value: new THREE.Matrix3()},
    },
  });
  mesh.material = material;
  const inverse = new THREE.Matrix4();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    inverse.copy(mesh.matrixWorld).invert();
    camera.getWorldDirection(material.uniforms.eyeDirection.value).transformDirection(inverse);
    material.uniforms.worldBasis.value.setFromMatrix4(mesh.matrixWorld);
  };
  return material;
}
