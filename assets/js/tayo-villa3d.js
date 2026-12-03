/**
 * TAYO Finance Brokers — Interactive 3D Luxury Villa Walkthrough (Three.js r128)
 * Multi-room travertine-and-glass lakeside villa with animated pocket doors,
 * crackling hearth fire, shimmering infinity pool, atmospheric shader dome,
 * 5 curated walkthrough waypoints, WASD/pointer controls, and 3D hotspots.
 */
(function () {
  'use strict';

  if (typeof THREE === 'undefined') return;

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  function makeProceduralTextures() {
    /* 1. Honed Roman Travertine */
    var travCv = document.createElement('canvas');
    travCv.width = 512; travCv.height = 512;
    var tc = travCv.getContext('2d');
    tc.fillStyle = '#d8cebe';
    tc.fillRect(0, 0, 512, 512);
    for (var i = 0; i < 420; i++) {
      var y = Math.random() * 512;
      var w = 40 + Math.random() * 260;
      var x = Math.random() * 512;
      tc.fillStyle = i % 3 === 0 ? 'rgba(176,162,142,0.18)' : 'rgba(244,238,228,0.16)';
      tc.fillRect(x, y, w, 1 + Math.random() * 2.5);
    }
    tc.strokeStyle = 'rgba(110,98,82,0.16)';
    tc.lineWidth = 1.5;
    for (var gy = 0; gy < 512; gy += 128) {
      tc.beginPath(); tc.moveTo(0, gy); tc.lineTo(512, gy); tc.stroke();
      for (var gx = (gy % 256 === 0 ? 0 : 128); gx < 512; gx += 256) {
        tc.beginPath(); tc.moveTo(gx, gy); tc.lineTo(gx, gy + 128); tc.stroke();
      }
    }
    var travTex = new THREE.CanvasTexture(travCv);
    travTex.wrapS = travTex.wrapT = THREE.RepeatWrapping;
    travTex.repeat.set(2.5, 1.5);

    /* 2. Smoked European Oak */
    var oakCv = document.createElement('canvas');
    oakCv.width = 512; oakCv.height = 512;
    var oc = oakCv.getContext('2d');
    oc.fillStyle = '#5a4332';
    oc.fillRect(0, 0, 512, 512);
    for (var j = 0; j < 8; j++) {
      var py = j * 64;
      oc.fillStyle = j % 2 === 0 ? 'rgba(42,30,21,0.22)' : 'rgba(122,94,68,0.14)';
      oc.fillRect(0, py, 512, 64);
      oc.fillStyle = 'rgba(28,19,13,0.4)';
      oc.fillRect(0, py, 512, 2);
      for (var k = 0; k < 28; k++) {
        oc.fillStyle = 'rgba(34,23,16,0.14)';
        oc.fillRect(Math.random() * 512, py + Math.random() * 62, 60 + Math.random() * 190, 1.5);
      }
    }
    var oakTex = new THREE.CanvasTexture(oakCv);
    oakTex.wrapS = oakTex.wrapT = THREE.RepeatWrapping;
    oakTex.repeat.set(3, 3);

    /* 3. Rippled Water Normal-style Bump */
    var watCv = document.createElement('canvas');
    watCv.width = 256; watCv.height = 256;
    var wc = watCv.getContext('2d');
    wc.fillStyle = '#808080';
    wc.fillRect(0, 0, 256, 256);
    for (var r = 0; r < 240; r++) {
      var rx = Math.random() * 256;
      var ry = Math.random() * 256;
      var rw = 18 + Math.random() * 64;
      var g = 112 + Math.floor(Math.random() * 34);
      wc.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
      wc.fillRect(rx, ry, rw, 2.2);
    }
    var waterTex = new THREE.CanvasTexture(watCv);
    waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
    waterTex.repeat.set(14, 14);

    return { travTex: travTex, oakTex: oakTex, waterTex: waterTex };
  }

  function createSkyMaterial() {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#0c0f16') },
        uHorizon: { value: new THREE.Color('#4d3428') },
        uGlow: { value: new THREE.Color('#c2ae8e') },
        uSunDir: { value: new THREE.Vector3(-0.45, 0.14, -0.88).normalize() },
        uGlowStrength: { value: 0.72 }
      },
      vertexShader: [
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uZenith;',
        'uniform vec3 uHorizon;',
        'uniform vec3 uGlow;',
        'uniform vec3 uSunDir;',
        'uniform float uGlowStrength;',
        'varying vec3 vWorldPos;',
        'void main() {',
        '  vec3 dir = normalize(vWorldPos);',
        '  float h = clamp(dir.y * 1.45 + 0.08, 0.0, 1.0);',
        '  vec3 col = mix(uHorizon, uZenith, pow(h, 0.65));',
        '  float sunAmt = max(dot(dir, uSunDir), 0.0);',
        '  col += uGlow * pow(sunAmt, 7.0) * 0.42 * uGlowStrength;',
        '  col += uGlow * exp(-abs(dir.y) * 9.0) * 0.25 * uGlowStrength;',
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
  }

  function initVilla3D(stageEl) {
    if (!stageEl) return null;

    var canvas = stageEl.querySelector('#tayo-villa-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'tayo-villa-canvas';
      stageEl.insertBefore(canvas, stageEl.firstChild);
    }

    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (_) {
      stageEl.classList.add('v3d-fallback');
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(stageEl.clientWidth || window.innerWidth, stageEl.clientHeight || window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#15171c', 0.0115);

    var camera = new THREE.PerspectiveCamera(42, (stageEl.clientWidth || 1280) / (stageEl.clientHeight || 800), 0.2, 240);

    var tex = makeProceduralTextures();

    /* --- Atmospheric Sky Dome & Stars --- */
    var skyMat = createSkyMaterial();
    var skyDome = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 20), skyMat);
    scene.add(skyDome);

    var starCount = 460;
    var starPos = new Float32Array(starCount * 3);
    for (var si = 0; si < starCount; si++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.44;
      var sr = 92;
      starPos[si * 3] = sr * Math.sin(phi) * Math.cos(theta);
      starPos[si * 3 + 1] = sr * Math.cos(phi) + 4;
      starPos[si * 3 + 2] = sr * Math.sin(phi) * Math.sin(theta);
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    var starMat = new THREE.PointsMaterial({ color: '#eae6de', size: 0.34, transparent: true, opacity: 0.62, fog: false });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    /* --- Global Lights --- */
    var hemiLight = new THREE.HemisphereLight('#788ca8', '#2a241d', 0.62);
    scene.add(hemiLight);

    var sunLight = new THREE.DirectionalLight('#ffb988', 1.35);
    sunLight.position.set(-22, 16, -18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);

    var fillLight = new THREE.DirectionalLight('#84a6c8', 0.42);
    fillLight.position.set(18, 9, 20);
    scene.add(fillLight);

    /* --- Shared Architectural Materials --- */
    var matTravertine = new THREE.MeshStandardMaterial({
      map: tex.travTex,
      roughness: 0.72,
      metalness: 0.04,
      color: '#e6ddd0'
    });
    var matDarkStone = new THREE.MeshStandardMaterial({
      map: tex.travTex,
      roughness: 0.82,
      metalness: 0.06,
      color: '#4f4a44'
    });
    var matCharcoalSteel = new THREE.MeshStandardMaterial({
      color: '#1b1a18',
      roughness: 0.38,
      metalness: 0.72
    });
    var matOak = new THREE.MeshStandardMaterial({
      map: tex.oakTex,
      roughness: 0.56,
      metalness: 0.05,
      color: '#8a694f'
    });
    var matGlass = new THREE.MeshPhysicalMaterial({
      color: '#cce0ea',
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.1,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var matSofa = new THREE.MeshStandardMaterial({
      color: '#dfd8cc',
      roughness: 0.9,
      metalness: 0.0
    });
    var matBrass = new THREE.MeshStandardMaterial({
      color: '#d4b47c',
      roughness: 0.24,
      metalness: 0.88
    });
    var matWarmGlow = new THREE.MeshBasicMaterial({ color: '#ffcf8f' });
    var matCoolPoolGlow = new THREE.MeshBasicMaterial({ color: '#78d8e6' });
    var matEmberGlow = new THREE.MeshBasicMaterial({ color: '#ff6e2b' });

    function addBox(parent, w, h, d, mat, x, y, z, shadowCast, shadowRecv) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = shadowCast !== false;
      m.receiveShadow = shadowRecv !== false;
      parent.add(m);
      return m;
    }

    var world = new THREE.Group();
    scene.add(world);

    /* --- 1. Mirror Lake & Shore Topography --- */
    var lakeMat = new THREE.MeshStandardMaterial({
      color: '#17232c',
      roughness: 0.09,
      metalness: 0.78,
      bumpMap: tex.waterTex,
      bumpScale: 0.025
    });
    var lake = new THREE.Mesh(new THREE.PlaneGeometry(210, 210), lakeMat);
    lake.rotation.x = -Math.PI / 2;
    lake.receiveShadow = true;
    world.add(lake);

    /* Rear Pine Shoreline Bank */
    var bankMat = new THREE.MeshStandardMaterial({ color: '#1b1d17', roughness: 0.95 });
    var bank = new THREE.Mesh(new THREE.BoxGeometry(110, 1.4, 48), bankMat);
    bank.position.set(0, 0.02, -26);
    bank.receiveShadow = true;
    world.add(bank);

    /* Stepping Stones over Water */
    [
      [1.2, 6.7],
      [1.6, 8.6],
      [2.2, 10.5],
      [2.9, 12.4],
      [3.7, 14.3]
    ].forEach(function (pt) {
      addBox(world, 1.85, 0.18, 1.15, matTravertine, pt[0], 0.14, pt[1], true, true);
      addBox(world, 1.72, 0.04, 0.06, matWarmGlow, pt[0], 0.08, pt[1] + 0.56, false, false);
    });

    /* --- 2. Cantilevered Stone Podium & Infinity Pool --- */
    var villa = new THREE.Group();
    world.add(villa);

    /* Main plinth left/center */
    addBox(villa, 13.6, 0.52, 11.4, matDarkStone, -4.0, 0.28, -0.4);
    addBox(villa, 13.4, 0.12, 11.2, matTravertine, -4.0, 0.56, -0.4);
    /* Right pool deck border framing infinity pool */
    addBox(villa, 7.6, 0.56, 3.8, matTravertine, 6.6, 0.30, -2.5);
    addBox(villa, 1.2, 0.56, 7.8, matTravertine, 9.8, 0.30, 1.6);
    addBox(villa, 7.6, 0.52, 0.35, matDarkStone, 6.6, 0.28, 5.4); /* infinity weir wall */
    addBox(villa, 6.4, 0.26, 5.6, new THREE.MeshStandardMaterial({ color: '#10313d', roughness: 0.4 }), 6.0, 0.18, 2.5);

    var poolWaterMat = new THREE.MeshStandardMaterial({
      color: '#1b6476',
      roughness: 0.06,
      metalness: 0.62,
      bumpMap: tex.waterTex,
      bumpScale: 0.018,
      transparent: true,
      opacity: 0.88
    });
    var poolWater = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.5), poolWaterMat);
    poolWater.rotation.x = -Math.PI / 2;
    poolWater.position.set(6.0, 0.48, 2.55);
    villa.add(poolWater);

    /* Underwater Pool Strip Glow & Pool Light */
    addBox(villa, 5.8, 0.05, 0.08, matCoolPoolGlow, 6.0, 0.26, 5.15, false, false);
    var poolGlow = new THREE.PointLight('#4cc4d9', 1.4, 14, 1.6);
    poolGlow.position.set(6.0, 0.65, 3.2);
    villa.add(poolGlow);

    /* Poolside Loungers */
    [3.8, 5.3].forEach(function (lx) {
      addBox(villa, 0.82, 0.18, 2.1, matOak, lx + 4.9, 0.72, 1.6);
      addBox(villa, 0.76, 0.08, 1.98, matSofa, lx + 4.9, 0.84, 1.6);
    });

    /* --- 3. Monolithic Travertine Volumes & Roof --- */
    /* West Solid Stone Wing */
    addBox(villa, 4.9, 3.9, 9.4, matTravertine, -8.3, 2.5, -0.9);
    /* Deep Rear Structural Core Wall */
    addBox(villa, 14.5, 4.0, 0.42, matTravertine, 0.9, 2.6, -4.6);
    /* Vertical Chimney Stack piercing upper roof */
    addBox(villa, 1.85, 8.1, 1.65, matTravertine, -4.9, 4.35, -0.35);

    /* Ground Roof Cantilever Slab */
    addBox(villa, 16.8, 0.34, 10.6, matCharcoalSteel, 1.1, 4.25, -0.1);
    addBox(villa, 16.4, 0.08, 10.2, matOak, 1.1, 4.06, -0.1, false, true);
    /* Perimeter Recessed Warm Roof Cove Light */
    addBox(villa, 11.4, 0.04, 0.08, matWarmGlow, 0.9, 4.04, 4.4, false, false);

    /* Architectural Pergola Louvres over East Terrace */
    for (var pl = 0; pl < 7; pl++) {
      addBox(villa, 0.12, 0.22, 4.6, matOak, 5.8 + pl * 0.68, 4.18, 1.4, true, false);
    }

    /* --- 4. Furnished Living Pavilion (Interior Floor, Furniture & Hearth) --- */
    /* Warm Interior Oak Floor */
    addBox(villa, 11.2, 0.06, 8.2, matOak, 0.3, 0.61, -0.4, false, true);
    /* Area Wool Rug */
    addBox(villa, 4.8, 0.03, 3.5, new THREE.MeshStandardMaterial({ color: '#c4baab', roughness: 0.95 }), -1.5, 0.65, -0.6, false, true);

    /* Low-profile L-Sofa facing the water & fireplace */
    addBox(villa, 3.4, 0.36, 1.05, matSofa, -1.3, 0.85, -1.65);
    addBox(villa, 3.4, 0.44, 0.22, matSofa, -1.3, 1.18, -2.06);
    addBox(villa, 1.05, 0.36, 2.35, matSofa, 0.1, 0.85, -0.95);
    addBox(villa, 0.22, 0.44, 2.35, matSofa, 0.52, 1.18, -0.95);

    /* Monolithic Travertine Coffee Table */
    addBox(villa, 1.35, 0.28, 0.9, matTravertine, -1.55, 0.80, -0.25);
    addBox(villa, 0.36, 0.08, 0.28, matCharcoalSteel, -1.7, 0.98, -0.35);

    /* Suspended Black Steel Fireplace & Flickering Firelight */
    var flpFlue = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.25, 16), matCharcoalSteel);
    flpFlue.position.set(-4.0, 2.95, 0.45);
    villa.add(flpFlue);
    var flpHood = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.62, 0.68, 20), matCharcoalSteel);
    flpHood.position.set(-4.0, 1.56, 0.45);
    villa.add(flpHood);
    addBox(villa, 1.1, 0.26, 1.1, matDarkStone, -4.0, 0.74, 0.45);
    var emberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matEmberGlow);
    emberMesh.scale.set(1.2, 0.45, 1.2);
    emberMesh.position.set(-4.0, 0.92, 0.45);
    villa.add(emberMesh);

    var fireLight = new THREE.PointLight('#ff8438', 2.4, 12, 1.5);
    fireLight.position.set(-3.75, 1.18, 0.45);
    villa.add(fireLight);

    /* Dining Area + Brass Pendant Chandelier */
    addBox(villa, 2.8, 0.08, 1.15, matOak, 3.0, 1.34, -0.9);
    [-1.1, 1.1].forEach(function (dx) {
      addBox(villa, 0.08, 0.72, 0.9, matCharcoalSteel, 3.0 + dx, 0.96, -0.9);
    });
    for (var ch = 0; ch < 3; ch++) {
      var cx = 2.1 + ch * 0.9;
      addBox(villa, 0.44, 0.44, 0.42, matDarkStone, cx, 0.84, -1.68);
      addBox(villa, 0.44, 0.44, 0.42, matDarkStone, cx, 0.84, -0.12);
    }
    /* Brass Linear Suspension Light */
    addBox(villa, 2.1, 0.05, 0.06, matBrass, 3.0, 2.85, -0.9, false, false);
    addBox(villa, 2.04, 0.03, 0.04, matWarmGlow, 3.0, 2.82, -0.9, false, false);
    addBox(villa, 0.02, 1.2, 0.02, matCharcoalSteel, 2.25, 3.45, -0.9, false, false);
    addBox(villa, 0.02, 1.2, 0.02, matCharcoalSteel, 3.75, 3.45, -0.9, false, false);

    var diningLight = new THREE.PointLight('#ffca88', 2.6, 15, 1.4);
    diningLight.position.set(2.8, 2.7, -0.9);
    villa.add(diningLight);

    var livingLight = new THREE.PointLight('#ffd29c', 2.3, 14, 1.4);
    livingLight.position.set(-1.3, 3.3, -0.7);
    villa.add(livingLight);

    /* Monolithic Kitchen Island & Back Cabinetry */
    addBox(villa, 4.4, 0.92, 0.95, matTravertine, 2.6, 1.07, -3.1);
    addBox(villa, 5.2, 3.2, 0.65, matOak, 2.6, 2.2, -4.15);
    addBox(villa, 4.8, 0.06, 0.1, matWarmGlow, 2.6, 2.05, -3.78, false, false);

    /* Floating Timber Staircase + Gallery Art */
    for (var st = 0; st < 11; st++) {
      addBox(villa, 1.35, 0.09, 0.34, matOak, -4.75, 0.85 + st * 0.34, -4.15 + st * 0.31);
    }
    addBox(villa, 2.2, 1.35, 0.08, matDarkStone, -1.6, 2.25, -4.35);
    addBox(villa, 1.9, 1.08, 0.04, new THREE.MeshStandardMaterial({ color: '#d5b98e', roughness: 0.7 }), -1.6, 2.25, -4.31);

    /* --- 5. Facade Glazing & Animated Motorised Pocket Sliding Doors --- */
    /* Fixed Left & Right Front Glass Bays */
    addBox(villa, 3.6, 3.45, 0.04, matGlass, -4.0, 2.34, 3.2, false, false);
    addBox(villa, 3.4, 3.45, 0.04, matGlass, 3.9, 2.34, 3.2, false, false);
    /* Structural Mullions */
    [-5.8, -2.2, 2.2, 5.6].forEach(function (mx) {
      addBox(villa, 0.09, 3.48, 0.12, matCharcoalSteel, mx, 2.34, 3.2);
    });
    /* East Elevation Pool-facing Glass Wall */
    addBox(villa, 0.04, 3.45, 6.8, matGlass, 5.65, 2.34, -0.35, false, false);
    addBox(villa, 0.1, 3.48, 0.1, matCharcoalSteel, 5.65, 2.34, -3.6);
    addBox(villa, 0.1, 3.48, 0.1, matCharcoalSteel, 5.65, 2.34, 0.0);

    /* Sliding Glass Pocket Doors (Central Foyer Threshold x = -2.2..2.2, z = 3.2) */
    var doorLeftGroup = new THREE.Group();
    doorLeftGroup.position.set(-1.1, 2.34, 3.25);
    addBox(doorLeftGroup, 2.18, 3.42, 0.04, matGlass, 0, 0, 0, false, false);
    addBox(doorLeftGroup, 2.22, 0.06, 0.08, matCharcoalSteel, 0, 1.71, 0);
    addBox(doorLeftGroup, 0.06, 3.42, 0.08, matCharcoalSteel, 1.09, 0, 0);
    villa.add(doorLeftGroup);

    var doorRightGroup = new THREE.Group();
    doorRightGroup.position.set(1.1, 2.34, 3.28);
    addBox(doorRightGroup, 2.18, 3.42, 0.04, matGlass, 0, 0, 0, false, false);
    addBox(doorRightGroup, 2.22, 0.06, 0.08, matCharcoalSteel, 0, 1.71, 0);
    addBox(doorRightGroup, 0.06, 3.42, 0.08, matCharcoalSteel, -1.09, 0, 0);
    villa.add(doorRightGroup);

    /* --- 6. Cantilevered Upper Mezzanine Suite --- */
    /* Upper travertine slab & master volume */
    addBox(villa, 9.6, 2.85, 6.2, matTravertine, -4.6, 5.82, -1.7);
    /* Open Corner Window & Warm Master Bedroom Interior */
    addBox(villa, 4.4, 2.2, 3.2, matOak, -2.1, 5.52, -0.6);
    addBox(villa, 4.5, 2.45, 0.04, matGlass, -2.0, 5.7, 1.42, false, false);
    addBox(villa, 0.04, 2.45, 3.6, matGlass, 0.25, 5.7, -0.35, false, false);
    addBox(villa, 2.2, 0.42, 1.9, matSofa, -2.0, 4.82, -1.1);
    var upperBedLight = new THREE.PointLight('#ffce92', 1.9, 10, 1.5);
    upperBedLight.position.set(-2.0, 6.1, -0.2);
    villa.add(upperBedLight);
    addBox(villa, 0.26, 0.26, 0.26, matWarmGlow, -3.2, 5.1, -1.8, false, false);

    /* Upper Roof Overhang */
    addBox(villa, 10.6, 0.3, 6.9, matCharcoalSteel, -4.4, 7.34, -1.4);
    /* Frameless Glass Balustrade on Upper Terrace (x: 0.4..7.2) */
    addBox(villa, 6.9, 1.05, 0.04, matGlass, 3.85, 4.92, 4.65, false, false);
    addBox(villa, 0.04, 1.05, 6.2, matGlass, 7.3, 4.92, 1.55, false, false);

    /* --- 7. Coastal Pines, Mist Layers & Warm Fireflies --- */
    var pineMatDark = new THREE.MeshStandardMaterial({ color: '#1b261d', roughness: 0.92 });
    var trunkMat = new THREE.MeshStandardMaterial({ color: '#2b2019', roughness: 0.95 });
    var pineCoords = [
      [-15, -10, 1.2], [-18, -5, 0.95], [-13.5, -16, 1.35], [-8, -14, 1.15],
      [-2, -13, 1.0], [5, -14, 1.3], [12, -12, 1.1], [15, -7, 0.9],
      [18, -14, 1.25], [-21, -14, 1.4], [22, -11, 1.05], [-11.5, 4.5, 0.85]
    ];
    var pines = [];
    pineCoords.forEach(function (c) {
      var pg = new THREE.Group();
      pg.position.set(c[0], 0.3, c[1]);
      var s = c[2];
      var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 3.4 * s, 7), trunkMat);
      tr.position.y = 1.7 * s;
      tr.castShadow = true;
      pg.add(tr);
      [0, 1, 2].forEach(function (tier) {
        var cone = new THREE.Mesh(new THREE.ConeGeometry((2.1 - tier * 0.45) * s, (3.2 - tier * 0.4) * s, 8), pineMatDark);
        cone.position.y = (3.4 + tier * 1.45) * s;
        cone.castShadow = true;
        pg.add(cone);
      });
      world.add(pg);
      pines.push(pg);
    });

    /* Subtle Drifting Lake Mist Layers */
    var mistMat = new THREE.MeshBasicMaterial({ color: '#d8d0c4', transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide });
    var mists = [];
    for (var mi = 0; mi < 4; mi++) {
      var mPlane = new THREE.Mesh(new THREE.PlaneGeometry(34, 9), mistMat);
      mPlane.rotation.x = -Math.PI / 2;
      mPlane.position.set((mi - 1.5) * 14, 0.22 + mi * 0.06, -9.5 - mi * 2.5);
      world.add(mPlane);
      mists.push(mPlane);
    }

    /* Warm Floating Dust Motes inside Living Pavilion */
    var moteCount = 45;
    var moteArr = new Float32Array(moteCount * 3);
    for (var k = 0; k < moteCount; k++) {
      moteArr[k * 3] = -4.5 + Math.random() * 9.5;
      moteArr[k * 3 + 1] = 0.9 + Math.random() * 2.8;
      moteArr[k * 3 + 2] = -3.8 + Math.random() * 6.5;
    }
    var moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(moteArr, 3));
    var moteMat = new THREE.PointsMaterial({ color: '#ffe2ad', size: 0.07, transparent: true, opacity: 0.65 });
    var motes = new THREE.Points(moteGeo, moteMat);
    villa.add(motes);

    /* --- Walkthrough Waypoints --- */
    var WAYPOINTS = [
      {
        id: 'approach',
        tag: '01 / 05',
        name: 'Lakefront Approach',
        pos: [11.8, 3.05, 16.6],
        look: [-2.8, 2.25, -0.4],
        fov: 42,
        doors: false
      },
      {
        id: 'foyer',
        tag: '02 / 05',
        name: 'Threshold & Atrium',
        pos: [0.35, 2.08, 6.8],
        look: [-0.35, 1.95, -1.6],
        fov: 45,
        doors: true
      },
      {
        id: 'living',
        tag: '03 / 05',
        name: 'Inside Living Pavilion',
        pos: [2.25, 2.1, 2.35],
        look: [-1.75, 1.82, -0.9],
        fov: 50,
        doors: true
      },
      {
        id: 'pool',
        tag: '04 / 05',
        name: 'Infinity Pool Terrace',
        pos: [9.6, 2.15, 6.1],
        look: [-0.7, 2.15, -0.6],
        fov: 44,
        doors: true
      },
      {
        id: 'upper',
        tag: '05 / 05',
        name: 'Mezzanine & Aerial',
        pos: [7.8, 6.5, 11.4],
        look: [-2.2, 3.6, -1.4],
        fov: 42,
        doors: false
      }
    ];

    var MOODS = {
      dusk: {
        zenith: '#0c0f16', horizon: '#5a392b', glow: '#c2ae8e', glowStr: 0.78,
        fog: '#15171c', fogDensity: 0.011, sunCol: '#ffb886', sunInt: 1.35,
        sunPos: [-22, 16, -18], hemiSky: '#788ca8', hemiInt: 0.62, stars: 0.65,
        interior: 1.0, exposure: 1.12, lake: '#17232c'
      },
      blue: {
        zenith: '#060a12', horizon: '#1e334a', glow: '#7aa4c9', glowStr: 0.45,
        fog: '#0d141d', fogDensity: 0.0125, sunCol: '#88b2e6', sunInt: 0.72,
        sunPos: [18, 14, -22], hemiSky: '#4e6f99', hemiInt: 0.48, stars: 0.92,
        interior: 1.25, exposure: 1.06, lake: '#0f1c26'
      },
      day: {
        zenith: '#426a8b', horizon: '#e6ded2', glow: '#fff5e0', glowStr: 0.55,
        fog: '#cbc5bb', fogDensity: 0.0075, sunCol: '#fff4df', sunInt: 1.85,
        sunPos: [16, 26, 14], hemiSky: '#cfe0ee', hemiInt: 0.95, stars: 0.0,
        interior: 0.35, exposure: 1.02, lake: '#244557'
      }
    };

    var HOTSPOTS = [
      { id: 'hs-borrow', label: '01 Pavilion · Borrowing Power', world: new THREE.Vector3(-1.5, 2.2, -0.4), href: '#quick-calculator' },
      { id: 'hs-refi', label: '02 Pool Deck · Refinance Check', world: new THREE.Vector3(5.8, 1.35, 3.9), href: '/refinance-comparison.html' },
      { id: 'hs-book', label: '03 Upper Wing · Free Strategy Call', world: new THREE.Vector3(-2.6, 5.8, 1.3), href: '#book' }
    ];

    /* --- Camera & Interactive State --- */
    var wpIdx = 0;
    var currentMood = 'dusk';
    var doorsOpen = false;
    var doorProgress = 0;
    var autoTour = false;
    var scrollOffset = 0;
    var userInteracted = false;

    var curPos = new THREE.Vector3(WAYPOINTS[0].pos[0], WAYPOINTS[0].pos[1], WAYPOINTS[0].pos[2]);
    var curLook = new THREE.Vector3(WAYPOINTS[0].look[0], WAYPOINTS[0].look[1], WAYPOINTS[0].look[2]);
    var curFov = WAYPOINTS[0].fov;

    var yawOffset = 0;
    var pitchOffset = 0;
    var walkOffset = new THREE.Vector3(0, 0, 0);
    var zoomDelta = 0;

    camera.position.copy(curPos);
    camera.lookAt(curLook);

    /* UI Bindings inside stageEl */
    var wpBtns = Array.prototype.slice.call(stageEl.querySelectorAll('[data-wp]'));
    var doorBtn = stageEl.querySelector('[data-villa-doors]');
    var tourBtn = stageEl.querySelector('[data-villa-tour]');
    var moodBtns = Array.prototype.slice.call(stageEl.querySelectorAll('[data-villa-mood]'));
    var statusEl = stageEl.querySelector('[data-villa-status]');
    var hsLayer = stageEl.querySelector('[data-villa-hotspots]');
    var hsEls = HOTSPOTS.map(function (h) {
      if (!hsLayer) return null;
      var a = document.createElement('a');
      a.className = 'v3d-pin';
      a.href = h.href;
      a.innerHTML = '<span class="v3d-pin-dot" aria-hidden="true"></span><span class="v3d-pin-txt">' + h.label + '</span>';
      a.addEventListener('click', function (ev) {
        if (h.href.charAt(0) === '#') {
          var target = document.querySelector(h.href);
          if (target) {
            ev.preventDefault();
            if (window.TAYO_MOTION && window.TAYO_MOTION.scrollTo) {
              window.TAYO_MOTION.scrollTo(target);
            } else {
              target.scrollIntoView({ behavior: 'smooth' });
            }
          }
        }
      });
      hsLayer.appendChild(a);
      return { def: h, el: a };
    }).filter(Boolean);

    function syncUI() {
      var wp = WAYPOINTS[wpIdx];
      wpBtns.forEach(function (b) {
        var active = Number(b.getAttribute('data-wp')) === wpIdx;
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        b.classList.toggle('is-active', active);
      });
      if (doorBtn) {
        doorBtn.setAttribute('aria-pressed', doorsOpen ? 'true' : 'false');
        doorBtn.textContent = doorsOpen ? 'Close Glass Doors' : 'Open Glass Doors';
      }
      if (tourBtn) {
        tourBtn.setAttribute('aria-pressed', autoTour ? 'true' : 'false');
        tourBtn.textContent = autoTour ? 'Pause Tour' : 'Auto Tour';
      }
      moodBtns.forEach(function (b) {
        var m = b.getAttribute('data-villa-mood');
        b.setAttribute('aria-pressed', m === currentMood ? 'true' : 'false');
        b.classList.toggle('is-active', m === currentMood);
      });
      if (statusEl) {
        statusEl.textContent = wp.tag + ' · ' + wp.name.toUpperCase();
      }
    }

    function setWaypoint(idx, fromAuto) {
      wpIdx = clamp(Math.round(idx), 0, WAYPOINTS.length - 1);
      var wp = WAYPOINTS[wpIdx];
      doorsOpen = wp.doors;
      yawOffset = 0;
      pitchOffset = 0;
      zoomDelta = 0;
      walkOffset.set(0, 0, 0);
      if (!fromAuto) autoTour = false;
      syncUI();
    }

    function setMood(mode) {
      if (!MOODS[mode]) return;
      currentMood = mode;
      syncUI();
    }

    wpBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        userInteracted = true;
        setWaypoint(Number(b.getAttribute('data-wp')), false);
      });
    });

    if (doorBtn) {
      doorBtn.addEventListener('click', function () {
        userInteracted = true;
        doorsOpen = !doorsOpen;
        syncUI();
      });
    }

    if (tourBtn) {
      tourBtn.addEventListener('click', function () {
        userInteracted = true;
        autoTour = !autoTour;
        if (autoTour) {
          tourClock = 0;
        }
        syncUI();
      });
    }

    moodBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        setMood(b.getAttribute('data-villa-mood'));
      });
    });

    var zoomInBtn = stageEl.querySelector('[data-villa-zoom="in"]');
    var zoomOutBtn = stageEl.querySelector('[data-villa-zoom="out"]');
    if (zoomInBtn) zoomInBtn.addEventListener('click', function () { zoomDelta = clamp(zoomDelta - 1.5, -5.5, 6); });
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', function () { zoomDelta = clamp(zoomDelta + 1.5, -5.5, 6); });

    /* Drag-to-Look / Orbit inside canvas */
    var dragging = false;
    var lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      autoTour = false;
      userInteracted = true;
      stageEl.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      syncUI();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) {
        var rect = stageEl.getBoundingClientRect();
        pointerParX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        pointerParY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        return;
      }
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yawOffset = clamp(yawOffset - dx * 0.0045, -1.15, 1.15);
      pitchOffset = clamp(pitchOffset - dy * 0.0032, -0.45, 0.52);
    });
    var endDrag = function () {
      dragging = false;
      stageEl.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    /* Keyboard Walkthrough Navigation */
    var keys = {};
    stageEl.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].indexOf(e.code) !== -1) {
        keys[e.code] = true;
        autoTour = false;
        userInteracted = true;
        if (e.code.indexOf('Arrow') === 0) e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) {
      delete keys[e.code];
    });

    /* Subtle Scroll Choreography */
    function updateScroll() {
      var rect = stageEl.getBoundingClientRect();
      var vh = window.innerHeight || 900;
      scrollOffset = clamp(-rect.top / Math.max(300, vh * 0.9), 0, 1);
    }
    window.addEventListener('scroll', updateScroll, { passive: true });
    updateScroll();

    /* Resize */
    function handleResize() {
      var w = stageEl.clientWidth || window.innerWidth;
      var h = stageEl.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    window.addEventListener('resize', handleResize);

    /* Animation Loop */
    var pointerParX = 0, pointerParY = 0;
    var smoothParX = 0, smoothParY = 0;
    var clockStart = performance.now();
    var prevTime = clockStart;
    var tourClock = 0;
    var running = true;

    var tmpVec = new THREE.Vector3();
    var targetMoodColorZenith = new THREE.Color();
    var targetMoodColorHorizon = new THREE.Color();
    var targetMoodColorGlow = new THREE.Color();
    var targetMoodFog = new THREE.Color();
    var targetMoodSun = new THREE.Color();
    var targetMoodSky = new THREE.Color();
    var targetMoodLake = new THREE.Color();

    syncUI();

    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);

      var dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      var t = (now - clockStart) * 0.001;

      /* Auto tour advances cleanly every ~5.8s */
      if (autoTour && !reducedMotion) {
        tourClock += dt;
        var tourSlot = Math.floor(tourClock / 5.5) % WAYPOINTS.length;
        if (tourSlot !== wpIdx) {
          setWaypoint(tourSlot, true);
        }
      }

      /* Smooth Door Slide */
      var doorTarget = doorsOpen ? 1 : 0;
      doorProgress = lerp(doorProgress, doorTarget, 1 - Math.exp(-5.2 * dt));
      doorLeftGroup.position.x = -1.1 - doorProgress * 1.95;
      doorRightGroup.position.x = 1.1 + doorProgress * 1.95;

      /* Keyboard Walk Offset */
      var speed = 4.2 * dt;
      if (keys.KeyW || keys.ArrowUp) walkOffset.z = clamp(walkOffset.z - speed, -4.5, 4.5);
      if (keys.KeyS || keys.ArrowDown) walkOffset.z = clamp(walkOffset.z + speed, -4.5, 4.5);
      if (keys.KeyA || keys.ArrowLeft) walkOffset.x = clamp(walkOffset.x - speed, -4.5, 4.5);
      if (keys.KeyD || keys.ArrowRight) walkOffset.x = clamp(walkOffset.x + speed, -4.5, 4.5);

      /* Camera Target Resolution */
      var wp = WAYPOINTS[wpIdx];
      var destPos = new THREE.Vector3(wp.pos[0], wp.pos[1], wp.pos[2]);
      var destLook = new THREE.Vector3(wp.look[0], wp.look[1], wp.look[2]);
      var destFov = wp.fov;

      /* If user hasn't left Waypoint 0 manually, scroll gently glides toward the villa threshold */
      if (wpIdx === 0 && !userInteracted && !autoTour && !reducedMotion) {
        var sCurve = scrollOffset * scrollOffset * (3 - 2 * scrollOffset);
        destPos.lerp(new THREE.Vector3(1.2, 2.15, 7.6), sCurve * 0.78);
        destLook.lerp(new THREE.Vector3(-0.6, 1.9, -1.2), sCurve * 0.65);
        doorsOpen = scrollOffset > 0.35;
      }

      /* Subtle parallax & drag orbit around focus */
      smoothParX = lerp(smoothParX, reducedMotion ? 0 : pointerParX, 0.08);
      smoothParY = lerp(smoothParY, reducedMotion ? 0 : pointerParY, 0.08);

      var offsetFromLook = destPos.clone().sub(destLook);
      if (zoomDelta !== 0) {
        var newLen = clamp(offsetFromLook.length() + zoomDelta, 2.4, 24);
        offsetFromLook.setLength(newLen);
      }
      var yaw = yawOffset + smoothParX * 0.055 + (autoTour && !reducedMotion ? Math.sin(t * 0.45) * 0.07 : 0);
      var cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      var rotX = offsetFromLook.x * cosY + offsetFromLook.z * sinY;
      var rotZ = -offsetFromLook.x * sinY + offsetFromLook.z * cosY;
      offsetFromLook.x = rotX;
      offsetFromLook.z = rotZ;
      offsetFromLook.y = clamp(offsetFromLook.y + pitchOffset * 3.8 + smoothParY * 0.16, -1.8, 12);

      var finalPos = destLook.clone().add(offsetFromLook).add(walkOffset);
      var finalLook = destLook.clone().add(walkOffset.clone().multiplyScalar(0.5));

      var damp = reducedMotion ? 1 : 1 - Math.exp(-3.6 * dt);
      curPos.lerp(finalPos, damp);
      curLook.lerp(finalLook, damp);
      curFov = lerp(curFov, destFov, damp);

      camera.position.copy(curPos);
      camera.lookAt(curLook);
      if (Math.abs(camera.fov - curFov) > 0.02) {
        camera.fov = curFov;
        camera.updateProjectionMatrix();
      }

      /* Mood Atmospheric Interpolation */
      var md = MOODS[currentMood];
      var mDamp = 1 - Math.exp(-3.0 * dt);
      skyMat.uniforms.uZenith.value.lerp(targetMoodColorZenith.set(md.zenith), mDamp);
      skyMat.uniforms.uHorizon.value.lerp(targetMoodColorHorizon.set(md.horizon), mDamp);
      skyMat.uniforms.uGlow.value.lerp(targetMoodColorGlow.set(md.glow), mDamp);
      skyMat.uniforms.uGlowStrength.value = lerp(skyMat.uniforms.uGlowStrength.value, md.glowStr, mDamp);
      scene.fog.color.lerp(targetMoodFog.set(md.fog), mDamp);
      scene.fog.density = lerp(scene.fog.density, md.fogDensity, mDamp);
      sunLight.color.lerp(targetMoodSun.set(md.sunCol), mDamp);
      sunLight.intensity = lerp(sunLight.intensity, md.sunInt, mDamp);
      sunLight.position.lerp(new THREE.Vector3(md.sunPos[0], md.sunPos[1], md.sunPos[2]), mDamp);
      hemiLight.color.lerp(targetMoodSky.set(md.hemiSky), mDamp);
      hemiLight.intensity = lerp(hemiLight.intensity, md.hemiInt, mDamp);
      starMat.opacity = lerp(starMat.opacity, md.stars, mDamp);
      lakeMat.color.lerp(targetMoodLake.set(md.lake), mDamp);
      renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, md.exposure, mDamp);

      /* Hearth Flame Flicker & Living Interior Warmth */
      var fireFlicker = reducedMotion ? 1.0 : (0.9 + Math.sin(t * 9.5) * 0.08 + Math.sin(t * 17.3) * 0.06);
      fireLight.intensity = 2.5 * fireFlicker * md.interior;
      livingLight.intensity = 2.3 * md.interior;
      diningLight.intensity = 2.6 * md.interior;
      upperBedLight.intensity = 1.9 * md.interior;
      poolGlow.intensity = 1.45 * clamp(md.interior, 0.35, 1.3);

      /* Subtle Ripples, Mist Drift, Pines Sway & Floating Dust */
      if (!reducedMotion) {
        tex.waterTex.offset.x = (t * 0.012) % 1;
        tex.waterTex.offset.y = (t * 0.008) % 1;
        mists.forEach(function (mp, idx) {
          mp.position.x = Math.sin(t * 0.08 + idx * 1.4) * 5 + (idx - 1.5) * 14;
        });
        pines.forEach(function (pg, idx) {
          pg.rotation.z = Math.sin(t * 0.75 + idx) * 0.008;
        });
        motes.position.y = Math.sin(t * 0.6) * 0.12;
      }

      renderer.render(scene, camera);

      /* Update 3D Projected Architectural Hotspots */
      if (hsEls.length) {
        var sw = stageEl.clientWidth || 1280;
        var sh = stageEl.clientHeight || 800;
        hsEls.forEach(function (item) {
          tmpVec.copy(item.def.world).project(camera);
          var onScreen = tmpVec.z > -1 && tmpVec.z < 1;
          var px = (tmpVec.x * 0.5 + 0.5) * sw;
          var py = (-tmpVec.y * 0.5 + 0.5) * sh;
          if (!onScreen || px < 24 || px > sw - 24 || py < 68 || py > sh - 86) {
            item.el.classList.remove('is-visible');
          } else {
            item.el.classList.add('is-visible');
            item.el.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0)';
          }
        });
      }
    }

    requestAnimationFrame(frame);

    window.TAYO_VILLA = {
      setWaypoint: function (i) { setWaypoint(i, false); },
      setMood: setMood,
      toggleDoors: function (v) {
        doorsOpen = typeof v === 'boolean' ? v : !doorsOpen;
        syncUI();
      },
      toggleTour: function (v) {
        autoTour = typeof v === 'boolean' ? v : !autoTour;
        syncUI();
      },
      getState: function () {
        return {
          waypoint: wpIdx,
          waypointName: WAYPOINTS[wpIdx].name,
          mood: currentMood,
          doorsOpen: doorsOpen,
          autoTour: autoTour
        };
      },
      destroy: function () {
        running = false;
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('scroll', updateScroll);
        renderer.dispose();
      }
    };

    return window.TAYO_VILLA;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var stage = document.getElementById('villa-stage');
    if (stage) initVilla3D(stage);
  });
})();
