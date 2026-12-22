// 3D model of Garden Cottage. Loaded only after the visitor taps "Explore in 3D".
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

type Vec3 = [number, number, number];
type Pair = [THREE.Color, THREE.Color];
/** One mesh: base64 Int16 x,y,z triples in hundredths of a unit. */
type Part = { part: string; color: string; n: number; xyz: string };
export type ViewName = "front" | "porch" | "above" | "back";

const C = (h: string) => new THREE.Color(h);
const mix = ([a, b]: Pair, t: number) => a.clone().lerp(b, t);

export async function mountCottage(host: HTMLElement, modelUrl: string) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const res = await fetch(modelUrl);
  if (!res.ok) throw new Error("model " + res.status);
  const parts: Part[] = await res.json();

  const R = new THREE.WebGLRenderer({ antialias: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  const S = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 5, 6000);
  const O = new OrbitControls(cam, R.domElement);
  O.enableDamping = !calm;
  O.maxPolarAngle = 1.5;
  O.minDistance = 90;
  O.maxDistance = 1300;
  O.enablePan = false;
  O.autoRotateSpeed = 1.2;
  const spin = (on: boolean) => {
    O.autoRotate = on;
  };
  spin(!calm);

  // In the page: sideways drags turn the model, and vertical swipes and the wheel still scroll the
  // page. Full screen: everything moves the model.
  const setFull = (on: boolean) => {
    O.enableZoom = on;
    R.domElement.style.touchAction = on ? "none" : "pan-y";
  };
  setFull(false);

  // Everything inside `plot` uses the model's axes: x right, y away from the gate, z up.
  const plot = new THREE.Group();
  plot.rotation.x = -Math.PI / 2;
  S.add(plot);

  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { t: { value: 1 } },
    vertexShader:
      "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;uniform float t;
void main(){float h=p.y;
vec3 d=mix(vec3(.86,.93,.97),vec3(.33,.62,.88),smoothstep(-.02,.6,h));
vec3 n=mix(vec3(.98,.48,.25),vec3(.76,.30,.44),smoothstep(-.02,.13,h));n=mix(n,vec3(.40,.21,.47),smoothstep(.1,.32,h));n=mix(n,vec3(.10,.09,.25),smoothstep(.28,.8,h));
vec3 gd=vec3(.80,.86,.80),gn=vec3(.13,.08,.17);
d=mix(gd,d,smoothstep(-.06,.0,h));n=mix(gn,n,smoothstep(-.06,.0,h));
gl_FragColor=vec4(mix(d,n,t),1.);}`,
  });
  S.add(new THREE.Mesh(new THREE.SphereGeometry(3500, 40, 24), sky));
  const sp: number[] = [];
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * 6.283,
      h = 0.22 + Math.random() * 0.75,
      r = Math.sqrt(1 - h * h);
    sp.push(3300 * r * Math.cos(a), 3300 * h, 3300 * r * Math.sin(a));
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)),
    new THREE.PointsMaterial({ color: "#fff", size: 2, sizeAttenuation: false, transparent: true }),
  );
  S.add(stars);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(3400, 96),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: 1 } },
      vertexShader:
        "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 p;uniform float t;void main(){float d=smoothstep(150.,2600.,length(p));vec3 a=mix(vec3(.74,.82,.72),vec3(.86,.93,.97),d),b=mix(vec3(.20,.12,.25),vec3(.98,.48,.25),d*d);b=mix(b,vec3(.55,.24,.36),smoothstep(.25,.7,d)*(1.-smoothstep(.7,1.,d))*.6);gl_FragColor=vec4(mix(a,b,t),1.);}",
    }),
  );
  ground.position.z = -7.4;
  plot.add(ground);
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(900, 48),
    new THREE.ShadowMaterial({ opacity: 0.2 }),
  );
  shade.position.z = -7.1;
  shade.receiveShadow = true;
  plot.add(shade);

  const hemi = new THREE.HemisphereLight(),
    sun = new THREE.DirectionalLight();
  S.add(hemi, sun, sun.target);
  sun.position.set(260, 330, 300);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.35;
  Object.assign(sun.shadow.camera, {
    left: -260,
    right: 260,
    top: 260,
    bottom: -260,
    near: 50,
    far: 1100,
  });
  const lamps: { light: THREE.PointLight; power: number }[] = [];
  const lamp = (
    x: number,
    y: number,
    z: number,
    power: number,
    reach: number,
    color = "#ffb469",
  ) => {
    const l = new THREE.PointLight(color, 0, reach, 1.6);
    l.position.set(x, y, z);
    plot.add(l);
    lamps.push({ light: l, power });
  };
  lamp(16, 2, 34, 300, 75);
  lamp(-26, -14, 26, 260, 60);
  lamp(28, -30, 12, 150, 90);
  lamp(-26, -22, 5, 90, 45, "#ffc27a");
  lamp(-66, -60, 7, 130, 75);
  lamp(-66, 35, 7, 120, 75);
  lamp(20, -206, 8, 160, 95);
  lamp(16, 104, 24, 150, 80);

  const glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  const vs = (u: string) =>
    `varying vec2 u;void main(){u=${u};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const beam = (x: number, y: number, z: number, h: number, up: boolean) => {
    const w = h * 1.1 + 4;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: up ? THREE.FrontSide : THREE.DoubleSide,
      uniforms: { t: { value: 1 }, h: { value: h }, w: { value: w } },
      vertexShader: vs("uv"),
      fragmentShader:
        "varying vec2 u;uniform float t,h,w;void main(){float d=u.y*h,x=abs(u.x-.5)*w,e=.9+d*.42;float a=smoothstep(e,e*.25,x)*exp(-d/7.5)*(1.-smoothstep(.8,1.,u.y));gl_FragColor=vec4(vec3(1.,.74,.42)*a*1.5*t,a*t);}",
    });
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2, 0);
    const p = new THREE.Mesh(g, m);
    p.rotation.x = up ? Math.PI / 2 : -Math.PI / 2;
    p.position.set(x, y - 0.16, z + (up ? 1.1 : -1.1));
    plot.add(p);
    glow.push(p);
  };
  for (const x of [-37.8, -13.6]) {
    beam(x, 0, 30.5, 17, true);
    beam(x, 0, 30.5, 22, false);
  }
  for (const x of [10.9, 39.3]) {
    beam(x, 18.1, 31, 6.4, true);
    beam(x, 18.1, 31, 22, false);
  }
  const pool = (x: number, y: number, r: number) => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 1 } },
      vertexShader: vs("uv-.5"),
      fragmentShader:
        "varying vec2 u;uniform float t;void main(){float a=pow(max(0.,1.-length(u)*2.),2.2);gl_FragColor=vec4(vec3(1.,.62,.28)*a*.85*t,a*t);}",
    });
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 32), m);
    p.position.set(x, y, 0.85);
    plot.add(p);
    glow.push(p);
  };
  for (const y of [-118, -75, -30, 15, 60]) pool(-73, y, 4.4);
  for (const x of [-66, -44, -22, 0, 22, 44, 66]) pool(x, 166, 11);
  for (const x of [3, 28, 54]) pool(x, -218, 8.5);

  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  const GLASS = "#3f86ad";
  for (const o of parts) {
    const b = Uint8Array.from(atob(o.xyz), (c) => c.charCodeAt(0));
    const q = new Int16Array(b.buffer),
      f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) f[i] = q[i] / 100;
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(f, 3));
    g.computeVertexNormals();
    const m = (mats[o.color] ??= new THREE.MeshStandardMaterial({
      color: o.color,
      roughness: o.color === GLASS ? 0.18 : 0.88,
      metalness: 0,
    }));
    const e = new THREE.Mesh(g, m);
    e.castShadow = o.part !== "base";
    e.receiveShadow = true;
    plot.add(e);
  }
  const glass = mats[GLASS];

  {
    const blade = new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-0.22, 0, 0, 0.22, 0, 0, 0, 0, 1.5, 0.22, 0, 0, -0.22, 0, 0, 0, 0, 1.5],
        3,
      ),
    );
    blade.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3),
    );
    const n = innerWidth < 700 ? 14000 : 26000;
    const G = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 1 }), n);
    const M = new THREE.Object3D(),
      c = new THREE.Color();
    // Paths, porch, planter and house: no grass there.
    const hard = (x: number, y: number) =>
      (x < -9.8 && y < -134.4) ||
      (x > -43.8 && x < -9.8 && y < -29) ||
      (x > -44 && x < 50.4 && y > -34.6 && y < -13.6) ||
      (x > -52.2 && x < -9 && y > -14.5 && y < 0.5) ||
      (x > -43.6 && x < 46.7 && y > -17 && y < 89);
    for (let i = 0; i < n;) {
      const x = Math.random() * 158 - 79,
        y = Math.random() * 405 - 226.5;
      if (hard(x, y)) continue;
      M.position.set(x, y, 0);
      M.rotation.set(
        (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.7,
        Math.random() * 6.283,
        "ZXY",
      );
      M.scale.setScalar(0.6 + Math.random() * 0.6);
      M.updateMatrix();
      G.setMatrixAt(i, M.matrix);
      G.setColorAt(i++, c.setHSL(0.27 + Math.random() * 0.035, 0.5, 0.3 + Math.random() * 0.14));
    }
    G.receiveShadow = true;
    plot.add(G);
  }

  let now = 1,
    goal = 1,
    dirty = true;
  const pal: Record<"sky" | "gr" | "sun", Pair> = {
    sky: [C("#dcebf7"), C("#8a78c8")],
    gr: [C("#8f9a7c"), C("#4a2f45")],
    sun: [C("#fff1da"), C("#ff9a6b")],
  };
  // 0 = day, 1 = evening.
  const paint = (t: number) => {
    sky.uniforms.t.value = t;
    stars.material.opacity = Math.max(0, t * 1.6 - 0.6) * 0.85;
    stars.visible = t > 0.4;
    hemi.color.copy(mix(pal.sky, t));
    hemi.groundColor.copy(mix(pal.gr, t));
    hemi.intensity = 1.7 * (1 - t) + 1.75 * t;
    sun.color.copy(mix(pal.sun, t));
    sun.intensity = 3 * (1 - t) + 0.85 * t;
    ground.material.uniforms.t.value = t;
    const on = Math.max(0, (t - 0.35) / 0.65);
    for (const l of lamps) l.light.intensity = l.power * on;
    for (const b of glow) {
      b.material.uniforms.t.value = on;
      b.visible = on > 0.01;
    }
    glass.emissive.set("#ffb35c");
    glass.emissiveIntensity = on * 0.85;
    glass.color.copy(mix([C(GLASS), C("#5a3a22")], on));
    R.toneMappingExposure = 1.02 + 0.12 * t;
    dirty = true;
  };
  const time = (evening: boolean) => {
    goal = evening ? 1 : 0;
    if (calm) {
      now = goal;
      paint(now);
    }
  };

  // Views: where to look, and from which side.
  const V: Record<ViewName, [Vec3, Vec3]> = {
    front: [
      [2, 0, 20],
      [95, -265, 62],
    ],
    porch: [
      [14, 0, 20],
      [30, -150, 16],
    ],
    above: [
      [0, -24, 0],
      [0, -190, 900],
    ],
    back: [
      [0, 60, 14],
      [-150, 330, 130],
    ],
  };
  const w = (a: Vec3) => new THREE.Vector3(a[0], a[2], -a[1]);
  type Flight = {
    p0: THREE.Vector3;
    t0: THREE.Vector3;
    p1: THREE.Vector3;
    t1: THREE.Vector3;
    k: number;
  };
  let fly: Flight | null = null;
  let W = 1;
  let H = 1;
  const view = (k: ViewName, jump = false) => {
    const [t, o] = V[k],
      a = W / H,
      s = a < 1.25 ? Math.min(2.1, 1.25 / a) : 1;
    const T = w(t),
      E = w(o).multiplyScalar(s).add(T);
    if (jump || calm) {
      cam.position.copy(E);
      O.target.copy(T);
      O.update();
      dirty = true;
    } else fly = { p0: cam.position.clone(), t0: O.target.clone(), p1: E, t1: T, k: 0 };
  };
  O.addEventListener("start", () => {
    fly = null;
  });
  O.addEventListener("change", () => {
    dirty = true;
  });

  host.append(R.domElement);
  const size = () => {
    W = host.clientWidth || 1;
    H = host.clientHeight || 1;
    R.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    R.render(S, cam);
  };
  size();
  view("front", true);
  paint(1);
  size();
  new ResizeObserver(size).observe(host);

  let last = performance.now();
  const tick = (n: number) => {
    const dt = Math.min(0.05, (n - last) / 1000);
    last = n;
    if (now !== goal) {
      now += (Math.sign(goal - now) * dt) / 1.8;
      if (Math.abs(goal - now) < dt / 1.8) now = goal;
      paint(now);
    }
    if (fly) {
      fly.k = Math.min(1, fly.k + dt / 1.3);
      const e = fly.k * fly.k * (3 - 2 * fly.k);
      cam.position.lerpVectors(fly.p0, fly.p1, e);
      O.target.lerpVectors(fly.t0, fly.t1, e);
      dirty = true;
      if (fly.k === 1) fly = null;
    }
    O.update(dt);
    if (dirty) {
      dirty = false;
      R.render(S, cam);
    }
  };
  // Stop drawing when the model is off screen.
  new IntersectionObserver(([e]) => R.setAnimationLoop(e.isIntersecting ? tick : null)).observe(
    host,
  );
  return { view, time, setFull, spin, spinning: !calm };
}
