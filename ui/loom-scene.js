import {
  AmbientLight, BufferGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFShadowMap,
  PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace, TextureLoader, WebGLRenderer,
} from 'three';

const FACE = '/assets/studio/loom-face.webp';
const INITIAL_YAW = Math.atan2(5, 6.65);
const INITIAL_ELEVATION = Math.atan2(5.2, Math.hypot(5, 6.65));
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function clothGeometry() {
  const columns = 44, rows = 62;
  const positions = [], uv = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const ridge = Math.exp(-(((v - .23 + .13 * u) / .15) ** 2));
      const y = .09 + .5 * ridge * (.45 + .55 * u) + .65 * (1 - v) ** 6 * u ** 3
        + .33 * v ** 8 * (1 - u) ** 3 + .08 * Math.sin(u * 6 + v * 4) * (v - .4) ** 2;
      const x = (u - .5) * 3.15 + .055 * Math.sin(v * 5) * (u - .5) + .08 * (1 - v) ** 4 * u;
      const z = (v - .5) * 4.72 - .13 * (1 - v) ** 3 * u ** 3 - .1 * v ** 5 * (1 - u) ** 3;
      positions.push(x, y, z);
      uv.push(u, 1 - v);
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col, b = a + columns + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Explicit activation. An unavailable GPU or a failed texture leaves the original poster in place.
export async function mountLoom(container) {
  if (!container.isConnected) throw new Error('The loom stage has closed.');
  const renderer = new WebGLRenderer({alpha: false, antialias: true, powerPreference: 'low-power'});
  const canvas = renderer.domElement;
  renderer.setClearColor(0x222625, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  let texture;
  try {
    texture = await new TextureLoader().loadAsync(FACE);
    if (!container.isConnected) throw new Error('The loom stage has closed.');
  } catch (error) {
    texture?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const scene = new Scene();
  const camera = new OrthographicCamera(-3, 3, 2.1, -2.1, .05, 35);
  scene.add(new AmbientLight(0xfff4e1, 1.68));
  const key = new DirectionalLight(0xffeed5, 2.05);
  key.position.set(-3.9, 7, -3.1);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: .2, far: 16});
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .018;
  key.shadow.bias = -.00036;
  key.shadow.radius = 3;
  scene.add(key);
  const material = new MeshStandardMaterial({
    map: texture, side: DoubleSide, alphaTest: .36, roughness: .97, metalness: 0,
  });
  const textile = new Mesh(clothGeometry(), material);
  textile.castShadow = true;
  textile.receiveShadow = true;
  scene.add(textile);

  // The darker selvedge gives the raised fabric a visible thickness at shallow angles.
  const rimMaterial = new MeshBasicMaterial({map: texture, color: 0x635344, side: DoubleSide, alphaTest: .38});
  const rim = new Mesh(textile.geometry, rimMaterial);
  rim.position.y = -.012;
  scene.add(rim);
  const floor = new Mesh(new PlaneGeometry(28,28), new ShadowMaterial({opacity: .43}));
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.018;
  scene.add(floor);

  canvas.className = 'loom-renderer';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style,{position:'absolute', inset:'0', width:'100%', height:'100%', display:'block', touchAction:'none', cursor:'grab'});
  const previousTabIndex = container.getAttribute('tabindex');
  if (previousTabIndex === null) container.tabIndex = 0;
  let yaw = INITIAL_YAW, elevation = INITIAL_ELEVATION;
  let frame = 0, pointer = null, disposed = false;

  function draw() {
    frame = 0;
    if (disposed || !container.isConnected) return;
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    const half = Math.max(2.03, 3.02 * h / w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * w / h;
    camera.left = -camera.right;
    camera.position.set(
      10 * Math.sin(yaw) * Math.cos(elevation),
      10 * Math.sin(elevation) + .11,
      10 * Math.cos(yaw) * Math.cos(elevation),
    );
    camera.lookAt(0,.11,0);
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    renderer.render(scene,camera);
  }
  function requestDraw() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw);
  }
  function rotate(dx,dy) {
    yaw = clamp(yaw + dx, INITIAL_YAW - 1.2, INITIAL_YAW + 1.2);
    elevation = clamp(elevation + dy, .26, 1.1);
    requestDraw();
  }
  function down(event) {
    if (event.button !== 0 || pointer) return;
    pointer = {id:event.pointerId, x:event.clientX, y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
    container.focus({preventScroll:true});
  }
  function move(event) {
    if (pointer?.id !== event.pointerId) return;
    rotate((pointer.x - event.clientX) * .006, (event.clientY - pointer.y) * .0045);
    pointer.x = event.clientX; pointer.y = event.clientY;
  }
  function up(event) {
    if (pointer?.id !== event.pointerId) return;
    pointer = null;
    canvas.style.cursor = 'grab';
  }
  function keyDown(event) {
    if (event.target !== container || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.shiftKey ? .16 : .065;
    switch (event.key) {
      case 'ArrowLeft': rotate(-step,0); break;
      case 'ArrowRight': rotate(step,0); break;
      case 'ArrowUp': rotate(0,step); break;
      case 'ArrowDown': rotate(0,-step); break;
      case 'Home': yaw=INITIAL_YAW; elevation=INITIAL_ELEVATION; requestDraw(); break;
      default: return;
    }
    event.preventDefault();
  }
  const listeners = new AbortController();
  const options = {signal:listeners.signal};
  const observer = new ResizeObserver(requestDraw);
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    listeners.abort();
    canvas.remove();
    if (previousTabIndex === null) container.removeAttribute('tabindex');
    else container.setAttribute('tabindex',previousTabIndex);
    textile.geometry.dispose(); material.dispose(); rimMaterial.dispose(); texture.dispose();
    floor.geometry.dispose(); floor.material.dispose();
    key.shadow.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }
  canvas.addEventListener('pointerdown',down,options);
  canvas.addEventListener('pointermove',move,options);
  canvas.addEventListener('lostpointercapture',up,options);
  canvas.addEventListener('pointerup',up,options);
  canvas.addEventListener('pointercancel',up,options);
  container.addEventListener('keydown',keyDown,options);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    dispose();
    container.dispatchEvent(new Event('loomcontextlost',{bubbles:true}));
  },options);
  try {
    container.append(canvas);
    observer.observe(container);
    draw();
  } catch (error) {
    dispose();
    throw error;
  }
  return dispose;
}
