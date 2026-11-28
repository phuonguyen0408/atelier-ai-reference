"""Generate the original Atelier jewelry and rigged top demo GLBs."""
from itertools import chain
from math import cos, pi, sin, sqrt
from pathlib import Path
import json
import struct

MODELS = Path(__file__).resolve().parents[1] / "public" / "models"
GOLD = ((0.78, 0.46, 0.17, 1), 0.96, 0.21)
SILVER = ((0.79, 0.82, 0.85, 1), 0.98, 0.16)
STONE = ((0.88, 0.93, 1, 1), 0.2, 0.1)


def scale(v, k):
    return tuple(value * k for value in v)


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def unit(v):
    return scale(v, 1 / sqrt(sum(x * x for x in v)))


def path_points(func, count, closed):
    return [func(2 * pi * i / (count if closed else count - 1)) for i in range(count)]


def tube(points, radius, closed=False, sides=12, material=GOLD):
    positions, normals, indices = [], [], []
    for index, point in enumerate(points):
        before = points[(index - 1) % len(points)] if closed else points[max(0, index - 1)]
        after = points[(index + 1) % len(points)] if closed else points[min(len(points) - 1, index + 1)]
        tangent = unit(plus(after, scale(before, -1)))
        axis = (0, 0, 1) if abs(tangent[2]) < 0.98 else (1, 0, 0)
        normal = unit(cross(tangent, axis))
        other = cross(tangent, normal)
        for side in range(sides):
            theta = 2 * pi * side / sides
            direction = plus(scale(normal, cos(theta)), scale(other, sin(theta)))
            positions.append(plus(point, scale(direction, radius)))
            normals.append(direction)
    for row in range(len(points) if closed else len(points) - 1):
        for side in range(sides):
            a = row * sides + side
            b = row * sides + (side + 1) % sides
            c = ((row + 1) % len(points)) * sides + side
            d = ((row + 1) % len(points)) * sides + (side + 1) % sides
            indices.extend([a, b, c, b, d, c])
    return positions, normals, indices, material


def oval(rx, ry, radius, material=GOLD, origin=(0, 0, 0)):
    points = path_points(lambda t: plus(origin, (rx * cos(t), ry * sin(t), 0)), 64, True)
    return tube(points, radius, True, material=material)


def sphere(origin, radii, material):
    rings = 20
    sides = 24
    positions, normals, indices = [], [], []
    for row in range(rings + 1):
        phi = row * pi / rings
        for side in range(sides):
            theta = 2 * pi * side / sides
            axis = sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta)
            positions.append(plus(origin, tuple(a * r for a, r in zip(axis, radii))))
            normals.append(unit(tuple(a / r for a, r in zip(axis, radii))))
    for row in range(rings):
        for side in range(sides):
            a = row * sides + side
            b = row * sides + (side + 1) % sides
            c, d = a + sides, b + sides
            indices.extend([a, b, c, b, d, c])
    return positions, normals, indices, material


def gemstone(origin):
    girdle = [plus(origin, (0.15 * cos(i * pi / 4), 0, 0.15 * sin(i * pi / 4))) for i in range(8)]
    crown = plus(origin, (0, 0.115, 0))
    bottom = plus(origin, (0, -0.10, 0))
    pos, normals, indices = [], [], []
    for index, a in enumerate(girdle):
        b = girdle[(index + 1) % len(girdle)]
        for first, second, tip in [(b, a, crown), (a, b, bottom)]:
            direction = unit(cross(plus(second, scale(first, -1)), plus(tip, scale(first, -1))))
            indices.extend([len(pos), len(pos) + 1, len(pos) + 2])
            pos.extend([first, second, tip])
            normals.extend([direction] * 3)
    return pos, normals, indices, STONE


def shirt_panels():
    linen = ((0.76, 0.64, 0.45, 1), 0, .87)
    trim = ((0.83, 0.72, 0.54, 1), 0, .78)
    panels = []
    for side in [-1, 1]:
        vertices, normals, indices = [], [], []
        columns, rows = 22, 25
        for row in range(rows):
            t = row / (rows - 1)
            for col in range(columns):
                u = 2 * col / (columns - 1) - 1
                neck = max(0, 1 - (abs(u) * 2.9) ** 2)
                shoulder = .43 - (.18 if side > 0 else .09) * neck - .13 * abs(u) ** 3
                x = u * (.47 + .03 * sin(pi * t))
                y = -.68 + (shoulder + .68) * t
                z = side * (.02 + .17 * sqrt(max(0, 1 - u * u)))
                vertices.append((x, y, z))
                normals.append(unit((u * .72, 0, side)))
        for row in range(rows - 1):
            for col in range(columns - 1):
                a = row * columns + col
                b, c, d = a + 1, a + columns, a + columns + 1
                indices.extend([a, b, c, b, d, c] if side > 0 else [a, c, b, b, c, d])
        panels.append((vertices, normals, indices, linen))
    for side in [-1, 1]:
        vertices, normals, indices = [], [], []
        sides, rows = 20, 19
        for row in range(rows):
            t = row / (rows - 1)
            for col in range(sides):
                theta = 2 * pi * col / sides
                normal = (0, cos(theta), sin(theta))
                vertices.append((side * (.42 + .57 * t), .25 + normal[1] * (.185 - .093 * t),
                                 normal[2] * (.135 - .055 * t)))
                normals.append(normal)
        for row in range(rows - 1):
            for col in range(sides):
                a = row * sides + col
                b = row * sides + (col + 1) % sides
                c, d = a + sides, b + sides
                indices.extend([a, b, c, b, d, c] if side < 0 else [a, c, b, b, c, d])
        panels.append((vertices, normals, indices, linen))
    panels.append(tube([(0, -.64 + i * .96 / 22, .20) for i in range(23)], .020, material=trim))
    for y in [-.52, -.34, -.16, .02, .20]:
        panels.append(sphere((0, y, .224), (.021, .021, .009), trim))
    return panels


SHIRT_RIG = [
    ("torso", None, (0, 0, 0)),
    ("leftUpperArm", 0, (-.46, .25, 0)),
    ("leftForearm", 1, (-.25, 0, 0)),
    ("rightUpperArm", 0, (.46, .25, 0)),
    ("rightForearm", 3, (.25, 0, 0)),
]


def skin_for_point(point):
    x, y, _ = point
    arm = 1 if x < 0 else 3
    if abs(x) <= .42 or y < 0:
        return (0, arm, arm + 1, 0), (1, 0, 0, 0)
    torso = max(0, 1 - (abs(x) - .42) / .16)
    forearm = max(0, min(1, (abs(x) - .58) / .28)) * (1 - torso)
    return (0, arm, arm + 1, 0), (torso, 1 - torso - forearm, forearm, 0)


LOWER_RIG = [
    ("pelvis", None, (0, 0, 0)), ("leftThigh", 0, (-.25, 0, 0)),
    ("leftShin", 1, (0, -.95, 0)), ("rightThigh", 0, (.25, 0, 0)),
    ("rightShin", 3, (0, -.95, 0)), ("bodice", 0, (0, 0, 0)),
]


def lower_weights(point):
    x,y,_ = point
    if y > 0:
        spine = min(1, y/.50)
        return (0,5,0,0),(1-spine,spine,0,0)
    leg = 1 if x<0 else 3
    pelvis = max(0,1+y/.32)
    shin = min(1,max(0,(-y-.70)/.50)) * (1-pelvis)
    return (0,leg,leg+1,0),(pelvis,1-pelvis-shin,shin,0)


def fabric_shell(sections, material, pleats=0):
    vertices,normals,indices = [],[],[]
    sides = 48
    for y,center,width,depth in sections:
        for i in range(sides):
            angle = 2*pi*i/sides
            fold = 1 + pleats*cos(10*angle)
            vertices.append((center+width*fold*cos(angle),y,depth*fold*sin(angle)))
            normals.append(unit((cos(angle)/width,0,sin(angle)/depth)))
    for row in range(len(sections)-1):
        for i in range(sides):
            a,b = row*sides+i,row*sides+(i+1)%sides
            indices.extend((a,b,a+sides,b,b+sides,a+sides))
    return vertices,normals,indices,material


def lower_garments():
    crepe = ((.024,.021,.028,1),0,.68)
    twill = ((.31,.209,.14,1),0,.91)
    waist = ((.26,.168,.111,1),0,.85)
    skirt = [(1.04,0,.33,.15),(.77,0,.41,.21),(.42,0,.30,.16),(.15,0,.39,.20),
             (-.10,0,.45,.22),(-.48,0,.49,.24),(-1,0,.54,.27),(-1.45,0,.60,.28),(-1.78,0,.63,.30)]
    dress = [fabric_shell(skirt,crepe,.034)]
    for side in (-1,1):
        dress.append(tube([(side*.24,1.02,.11),(side*.33,1.22,0),(side*.24,1.02,-.11)],.038,material=crepe))
    pants = [fabric_shell([(.22,0,.37,.188),(.13,0,.385,.197),(-.09,0,.43,.20),(-.27,0,.45,.20)],twill),
             fabric_shell([(.22,0,.376,.194),(.14,0,.39,.201)],waist)]
    for side in (-1,1):
        leg = [(y,side*c,w,d) for y,c,w,d in [(-.19,.21,.23,.19),(-.46,.23,.22,.18),
                (-.85,.25,.20,.16),(-1.03,.25,.205,.15),(-1.48,.26,.218,.15),(-1.92,.26,.23,.15)]]
        pants.append(fabric_shell(leg,twill,.025))
    return dress,pants


def export_glb(filename, surfaces, rig=None, weight_fn=skin_for_point):
    data = bytearray()
    nodes, meshes, views, accessors, materials = [], [], [], [], []

    def store(values, code, kind, target):
        start = len(data)
        data.extend(struct.pack("<" + code * len(values), *values))
        views.append({"buffer": 0, "byteOffset": start, "byteLength": len(data) - start, "target": target})
        while len(data) % 4:
            data.append(0)
        if target is None:
            del views[-1]["target"]
        accessor = {"bufferView": len(views) - 1, "componentType": {"f": 5126, "H": 5123}[code],
                    "count": len(values) // {"VEC3": 3, "VEC4": 4, "SCALAR": 1, "MAT4": 16}[kind], "type": kind}
        accessors.append(accessor)
        return len(accessors) - 1

    for vertices, normals, indices, (color, metallic, roughness) in surfaces:
        position = store(list(chain.from_iterable(vertices)), "f", "VEC3", 34962)
        accessors[position]["min"] = [min(axis) for axis in zip(*vertices)]
        accessors[position]["max"] = [max(axis) for axis in zip(*vertices)]
        normal = store(list(chain.from_iterable(normals)), "f", "VEC3", 34962)
        index = store(indices, "H", "SCALAR", 34963)
        material = len(materials)
        materials.append({"pbrMetallicRoughness": {
            "baseColorFactor": color, "metallicFactor": metallic, "roughnessFactor": roughness}})
        if color == STONE[0]:
            materials[-1]["name"] = "Atelier zirconia"
        attributes = {"POSITION": position, "NORMAL": normal}
        if rig:
            joints, weights = zip(*(weight_fn(point) for point in vertices))
            attributes["JOINTS_0"] = store(list(chain.from_iterable(joints)), "H", "VEC4", 34962)
            attributes["WEIGHTS_0"] = store(list(chain.from_iterable(weights)), "f", "VEC4", 34962)
            materials[-1]["doubleSided"] = True
        meshes.append({"primitives": [{"attributes": attributes, "indices": index, "material": material}]})
        nodes.append({"mesh": len(meshes) - 1})

    extra = {}
    roots = list(range(len(nodes)))
    if rig:
        joint_start = len(nodes)
        worlds, bind_matrices = [], []
        for name, parent, offset in rig:
            world = offset if parent is None else plus(worlds[parent], offset)
            worlds.append(world)
            x, y, z = world
            bind_matrices.extend([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1])
            if parent is not None:
                nodes[joint_start + parent].setdefault("children", []).append(len(nodes))
            nodes.append({"name": name, "translation": offset})
        for root in roots:
            nodes[root]["skin"] = 0
        roots.append(joint_start)
        extra["skins"] = [{"joints": list(range(joint_start, len(nodes))), "skeleton": joint_start,
                           "inverseBindMatrices": store(bind_matrices, "f", "MAT4", None)}]

    scene = {"asset": {"version": "2.0", "generator": "Atelier AI original fitting assets"},
             "scene": 0, "scenes": [{"nodes": roots}], "nodes": nodes,
             "meshes": meshes, "materials": materials, "accessors": accessors,
             "bufferViews": views, "buffers": [{"byteLength": len(data)}], **extra}
    description = json.dumps(scene, separators=(",", ":")).encode()
    description += b" " * (-len(description) % 4)
    header = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(description) + 8 + len(data))
    (MODELS / filename).write_bytes(header + struct.pack("<I4s", len(description), b"JSON") +
                                    description + struct.pack("<I4s", len(data), b"BIN\x00") + data)


def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    necklace = [(0.51 * cos(t), 0.14 - 0.42 * sin(t), 0.04 * sin(t))
                for t in (pi * i / 76 for i in range(77))]
    hook = [(.125 * cos(t), -0.11 + .17 * sin(t), .045 * cos(t))
            for t in (1.62 * pi * i / 32 for i in range(33))]
    export_glb("aureole.glb", [oval(.5, .5, .062)])
    export_glb("eclat.glb", [oval(.52, .50, .052, SILVER), gemstone((0, .58, 0))])
    export_glb("sol.glb", [oval(.60, .49, .047)])
    export_glb("lune.glb", [tube(necklace, .018), oval(.041, .051, .014, origin=(0, -.29, .04)),
                            sphere((0, -.399, .04), (.10, .118, .027), GOLD)])
    export_glb("perle.glb", [tube(hook, .023, material=SILVER),
                             sphere((.03, -.40, .015), (.118, .183, .071), SILVER)])
    export_glb("linen-studio.glb", shirt_panels(), SHIRT_RIG)
    dress,pants = lower_garments()
    export_glb("noir-evening.glb",dress,LOWER_RIG,lower_weights)
    export_glb("everyday-tailor.glb",pants,LOWER_RIG,lower_weights)


if __name__ == "__main__":
    main()
