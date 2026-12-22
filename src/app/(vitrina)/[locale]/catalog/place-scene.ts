import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BUILDINGS, CARS, GREEN, MARKET, PITCHES, ROADS, SHOPS, TRACK, TREES } from "./place-data";

const SKY = "#dfe5ec";
const OURS = SHOPS.flatMap((shop) => shop.cells);
/** Mijlocul dintre buticele noastre: în jurul lui se rotește macheta. */
const CENTRE = [0, 1].map((axis) => SHOPS.reduce((sum, shop) => sum + shop.cells[0][axis], 0) / SHOPS.length);
/** Variație stabilă de la un obiect la altul, aceeași la fiecare încărcare. */
const jitter = (index: number) => ((Math.sin(index * 127.1) * 43758.5453) % 1 + 1) % 1;

function outline(points: number[], from = 0) {
  const shape = new Shape();
  for (let i = from; i < points.length; i += 2) {
    if (i === from) shape.moveTo(points[i], points[i + 1]);
    else shape.lineTo(points[i], points[i + 1]);
  }
  return shape;
}

/** Forme plate pe sol, culcate din planul hărții (x est, y nord) în scenă. */
function flat(shapes: Shape[], color: string, height: number) {
  const mesh = new Mesh(new ShapeGeometry(shapes), new MeshLambertMaterial({ color }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = height;
  mesh.receiveShadow = true;
  return mesh;
}

function roads() {
  const positions: number[] = [];
  for (const [width, ...points] of ROADS) {
    for (let i = 0; i + 3 < points.length; i += 2) {
      const [x1, y1, x2, y2] = points.slice(i, i + 4);
      const length = Math.hypot(x2 - x1, y2 - y1) || 1;
      // Fiecare segment iese puțin peste capete, ca să nu rămână goluri în curbe.
      const ux = (x2 - x1) / length;
      const uy = (y2 - y1) / length;
      const [ax, ay, bx, by] = [x1 - ux, y1 - uy, x2 + ux, y2 + uy];
      const [nx, ny] = [(-uy * width) / 2, (ux * width) / 2];
      const corner = (x: number, y: number) => positions.push(x, 0, -y);
      corner(ax + nx, ay + ny);
      corner(ax - nx, ay - ny);
      corner(bx - nx, by - ny);
      corner(ax + nx, ay + ny);
      corner(bx - nx, by - ny);
      corner(bx + nx, by + ny);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ color: "#b9c2cd" }));
  mesh.position.y = 0.12;
  mesh.receiveShadow = true;
  return mesh;
}

function buildings() {
  const geometry = mergeGeometries(
    BUILDINGS.map(([height, ...points]) => new ExtrudeGeometry(outline(points), { depth: height, bevelEnabled: false })),
  );
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ color: "#f4f6f8" }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

type Place = (dummy: Object3D, index: number) => void;

function crowd(geometry: BufferGeometry, count: number, color: (index: number) => Color, place: Place) {
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial(), count);
  const dummy = new Object3D();
  for (let i = 0; i < count; i += 1) {
    dummy.scale.set(1, 1, 1);
    place(dummy, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color(i));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function market() {
  const group = new Group();
  const cell = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  group.add(
    crowd(cell, MARKET.length, (i) => new Color("#cdd5de").offsetHSL(0, 0, (jitter(i) - 0.5) * 0.09), (dummy, i) => {
      const [x, y, length, depth, angle, height] = MARKET[i];
      dummy.position.set(x, 0, -y);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(length - 0.12, height, depth - 0.1);
    }),
    // Rulourile de la intrare, pe ambele laturi.
    crowd(cell, MARKET.length, () => new Color("#8793a1"), (dummy, i) => {
      const [x, y, length, depth, angle] = MARKET[i];
      dummy.position.set(x, 0, -y);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(length * 0.72, 2.1, depth + 0.02);
    }),
  );
  return group;
}

function shop([x, y, length, depth, angle, height]: (typeof OURS)[number]) {
  const group = new Group();
  const blue = new MeshLambertMaterial({ color: "#1c49c8", emissive: "#1c49c8", emissiveIntensity: 0.35 });
  const body = new Mesh(new BoxGeometry(length, height + 0.7, depth + 0.5), blue);
  body.position.y = (height + 0.7) / 2;
  const door = new Mesh(new BoxGeometry(length * 0.7, 2.1, depth + 0.6), new MeshLambertMaterial({ color: "#ffffff" }));
  door.position.y = 1.05;
  group.add(body, door);
  group.position.set(x, 0, -y);
  group.rotation.y = angle;
  group.traverse((object) => (object.castShadow = true));
  return group;
}

/** Coroană neregulată: o sferă fină, umflată și scobită în mai multe locuri. */
function crown(detail: number) {
  const facets = new IcosahedronGeometry(1, detail);
  facets.deleteAttribute("normal").deleteAttribute("uv");
  const geometry = mergeVertices(facets);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const lumps =
      Math.sin(x * 4.1 + 1.3) * Math.sin(y * 3.7 + 0.4) * Math.sin(z * 4.6 + 2.1) * 0.26 +
      Math.sin(x * 10 + y * 6) * Math.sin(z * 11 - y * 8) * 0.07;
    position.setXYZ(i, x * (1 + lumps), y * (1 + lumps), z * (1 + lumps));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function trees() {
  const near: number[] = [];
  const far: number[] = [];
  for (let i = 0; i < TREES.length; i += 2) {
    (Math.hypot(TREES[i] - CENTRE[0], TREES[i + 1] - CENTRE[1]) < 110 ? near : far).push(i);
  }
  const group = new Group();
  // Detaliu doar lângă piață; pădurea de peste drum se vede de departe.
  for (const [list, detail] of [[near, 9], [far, 2]] as const) {
    group.add(
      crowd(
        crown(detail),
        list.length,
        (i) => new Color("#7f927a").offsetHSL((jitter(list[i]) - 0.5) * 0.03, 0, (jitter(list[i] + 3) - 0.5) * 0.09),
        (dummy, i) => {
          const size = 2.3 + jitter(list[i] + 500) * 1.5;
          dummy.position.set(TREES[list[i]], size * 1.5, -TREES[list[i] + 1]);
          dummy.rotation.set(0, jitter(list[i] + 9) * 6, 0);
          dummy.scale.set(size, size * (1.1 + jitter(list[i] + 70) * 0.4), size);
        },
      ),
    );
  }
  return group;
}

function cars() {
  const body = new BoxGeometry(4.3, 0.85, 1.8).translate(0, 0.65, 0);
  const cabin = new BoxGeometry(2.3, 0.65, 1.6).translate(-0.2, 1.35, 0);
  const paint = ["#ffffff", "#aab3bf", "#5b6675", "#2f3947", "#dfe4ea"];
  return crowd(
    mergeGeometries([body, cabin]),
    CARS.length / 3,
    (i) => new Color(paint[Math.floor(jitter(i + 40) * paint.length)]),
    (dummy, i) => {
      dummy.position.set(CARS[i * 3], 0, -CARS[i * 3 + 1]);
      dummy.rotation.set(0, CARS[i * 3 + 2] / 100, 0);
    },
  );
}

export type View = { angle: number; near: number };
export type Pin = { id: string; at: [x: number, y: number, height: number] };

/**
 * Macheta 3D a zonei. `render` primește unghiul din care privim și cât de aproape
 * suntem (0 = tot cartierul, 1 = piața) și spune unde cad etichetele pe ecran.
 */
export function createPlace(canvas: HTMLCanvasElement, pins: Pin[]) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  // Soarele și clădirile stau pe loc: umbrele se calculează o singură dată.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  scene.background = new Color(SKY);
  const fog = new Fog(SKY, 200, 700);
  scene.fog = fog;

  const sun = new DirectionalLight("#fff6e8", 2.5);
  sun.position.set(-190, 230, 130);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 640 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, new HemisphereLight("#eaf1ff", "#b9b4a8", 1.7));

  const ground = new Mesh(new PlaneGeometry(2400, 2400), new MeshLambertMaterial({ color: "#d9dfe5" }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(
    ground,
    flat(GREEN.map((points) => outline(points)), "#b8c6b1", 0.05),
    flat([outline(TRACK)], "#c79a86", 0.16),
    flat(PITCHES.map((points) => outline(points)), "#a5bb9b", 0.22),
    roads(),
    buildings(),
    market(),
    ...OURS.map(shop),
    trees(),
    cars(),
  );

  const camera = new PerspectiveCamera(36, 1, 1, 1400);
  const target = new Vector3();
  const spot = new Vector3();
  const size = new Vector2();
  const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

  return {
    resize(width: number, height: number) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Pe ecranele înguste ne dăm mai în spate, ca să încapă aceeași zonă.
      camera.fov = width < height * 1.15 ? 46 : 36;
      camera.updateProjectionMatrix();
    },
    render({ angle, near }: View, shift = 0) {
      const distance = mix(520, 158, near);
      const tilt = mix(0.95, 0.6, near);
      target.set(mix(0, CENTRE[0] + 3, near), 0, mix(0, -CENTRE[1] - 6, near));
      camera.position.set(
        target.x + Math.sin(angle) * Math.cos(tilt) * distance,
        Math.sin(tilt) * distance,
        target.z + Math.cos(angle) * Math.cos(tilt) * distance,
      );
      camera.lookAt(target);
      // Panoul cu adresa acoperă stânga: mutăm centrul imaginii în partea liberă.
      const { x: width, y: height } = renderer.getSize(size);
      camera.setViewOffset(width, height, -shift, 0, width, height);
      fog.near = distance + 60;
      fog.far = distance + 420;
      renderer.render(scene, camera);
      return pins.map((pin) => {
        spot.set(pin.at[0], pin.at[2], -pin.at[1]).project(camera);
        return { id: pin.id, x: ((spot.x + 1) / 2) * width, y: ((1 - spot.y) / 2) * height, visible: spot.z < 1 };
      });
    },
    dispose() {
      scene.traverse((object) => {
        if (object instanceof Mesh) {
          object.geometry.dispose();
          (object.material as MeshLambertMaterial).dispose();
        }
      });
      renderer.dispose();
    },
  };
}
