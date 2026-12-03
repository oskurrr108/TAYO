/* TAYO Interactive 3D Architectural Glass Residence - Three.js r128 */
(function () {
  var canvas = document.getElementById("scene");
  if (!canvas) return;
  if (!window.THREE) {
    canvas.style.display = "none";
    return;
  }

  var stage = canvas.closest(".tayo-scene-stage") || canvas.parentElement;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    canvas.style.display = "none";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c1324, 0.036);

  var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 180);
  camera.userData.scroll = 0;

  // Lighting themes (Evening Gold Dusk vs Twilight Ocean Blue)
  var ambient = new THREE.AmbientLight(0x4c5d85, 1.15);
  scene.add(ambient);

  var moon = new THREE.DirectionalLight(0xc2d5f5, 0.72);
  moon.position.set(-8, 11, -6);
  scene.add(moon);

  var keyLight = new THREE.DirectionalLight(0xffe1b0, 0.65);
  keyLight.position.set(9, 8, 9);
  scene.add(keyLight);

  var warm = new THREE.PointLight(0xffc46b, 2.5, 22);
  warm.position.set(0, 1.9, 0.5);
  scene.add(warm);

  var goldLight = new THREE.PointLight(0xd8c08a, 1.35, 32);
  goldLight.position.set(7, 4.5, 7);
  scene.add(goldLight);

  var poolLight = new THREE.PointLight(0x38a3e0, 1.1, 12);
  poolLight.position.set(2.6, -0.3, 1.1);
  scene.add(poolLight);

  var house = new THREE.Group();
  scene.add(house);

  var rockMat = new THREE.MeshStandardMaterial({ color: 0x1a243d, roughness: 0.92, metalness: 0.12, flatShading: true });
  var slateMat = new THREE.MeshStandardMaterial({ color: 0x111a30, roughness: 0.65, metalness: 0.38 });
  var timberMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.72, metalness: 0.08 });
  var glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeeff, metalness: 0.12, roughness: 0.06, transparent: true, opacity: 0.3 });
  var goldMat = new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.3, metalness: 0.78, emissive: 0x5c461c, emissiveIntensity: 0.5 });

  // Cliff & terraced plinth
  var cliff = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 2.35, 2.7, 8), rockMat);
  cliff.position.y = -2.55;
  house.add(cliff);

  var deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.34, 4.9), slateMat);
  deck.position.y = -1.05;
  house.add(deck);

  // Main pavilion + cantilevered upper wing
  var glass = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.9, 3.7), glassMat);
  glass.position.y = 0.35;
  house.add(glass);

  var interiorCore = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.65, 2.9), timberMat);
  interiorCore.position.y = 0.25;
  house.add(interiorCore);

  var roof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 4.9), slateMat);
  roof.position.y = 1.48;
  house.add(roof);

  var upperPavilion = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.25, 2.6), glassMat);
  upperPavilion.position.set(-0.85, 2.22, -0.2);
  house.add(upperPavilion);

  var upperRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 3.1), slateMat);
  upperRoof.position.set(-0.85, 2.92, -0.2);
  house.add(upperRoof);

  var roofTrim = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.08, 0.45), goldMat);
  roofTrim.position.set(0, 1.35, 2.28);
  house.add(roofTrim);

  var roofTrim2 = roofTrim.clone();
  roofTrim2.position.z = -2.28;
  house.add(roofTrim2);

  var upperTrim = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.07, 0.3), goldMat);
  upperTrim.position.set(-0.85, 2.82, 1.25);
  house.add(upperTrim);

  // Structural columns
  var cols = [];
  var colCoords = [
    [-2.5, -1.65],
    [2.5, -1.65],
    [-2.5, 1.65],
    [2.5, 1.65]
  ];
  colCoords.forEach(function (pt) {
    var c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.15, 10), goldMat);
    c.position.set(pt[0], 0.32, pt[1]);
    house.add(c);
    cols.push(c);
  });

  // Warm backlit architectural windows (lower + upper)
  var winMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffbc60, emissiveIntensity: 1.45 });
  var wins = [];
  for (var i = 0; i < 8; i++) {
    var w = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.85), winMat.clone());
    w.position.set(-1.95 + (i % 4) * 1.3, 0.32, i < 4 ? 1.88 : -1.88);
    w.rotation.y = i < 4 ? 0 : Math.PI;
    house.add(w);
    wins.push(w);
  }
  for (var j = 0; j < 2; j++) {
    var uw = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72), winMat.clone());
    uw.position.set(-1.45 + j * 1.22, 2.22, 1.12);
    house.add(uw);
    wins.push(uw);
  }

  // Illuminated infinity pool & stepping stones
  var pool = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.16, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x38a3e0, emissive: 0x2482bd, emissiveIntensity: 0.65, roughness: 0.12 })
  );
  pool.position.set(2.55, -0.9, 1.05);
  house.add(pool);

  var step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 2.2), slateMat);
  step.position.set(3.95, -1.68, -0.35);
  house.add(step);

  // Kinetic intro piece list
  var pieces = [
    [cliff, 0],
    [deck, 0.18],
    [interiorCore, 0.32],
    [glass, 0.44],
    [roof, 0.6],
    [roofTrim, 0.72],
    [roofTrim2, 0.78],
    [upperPavilion, 0.92],
    [upperRoof, 1.06],
    [upperTrim, 1.14],
    [pool, 1.24],
    [step, 1.34]
  ];
  cols.forEach(function (c, idx) {
    pieces.push([c, 0.75 + idx * 0.06]);
  });
  wins.forEach(function (wMesh, idx) {
    pieces.push([wMesh, 1.05 + idx * 0.05]);
  });

  function resetIntro() {
    t = 0;
    pieces.forEach(function (pair) {
      var m = pair[0];
      if (!m.userData.init) {
        m.userData.homeY = m.position.y;
        m.userData.delay = pair[1];
        m.userData.rx = (Math.random() * 2 - 1) * 0.75;
        m.userData.ry = (Math.random() * 2 - 1) * 1.1;
        m.userData.init = true;
      }
      if (!reduced) {
        m.position.y = m.userData.homeY + 8.5;
        m.scale.setScalar(0.001);
      } else {
        m.position.y = m.userData.homeY;
        m.scale.setScalar(1);
        m.rotation.x = 0;
      }
    });
  }

  // Water plane
  var water = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({ color: 0x091326, roughness: 0.22, metalness: 0.62, transparent: true, opacity: 0.94 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -3.95;
  scene.add(water);

  // Starfield
  var starGeo = new THREE.BufferGeometry();
  var N = 750;
  var pos = new Float32Array(N * 3);
  for (var sIdx = 0; sIdx < N; sIdx++) {
    var rr = 28 + Math.random() * 44;
    var theta = Math.random() * Math.PI * 2;
    var phi = Math.acos(2 * Math.random() - 1);
    pos[sIdx * 3] = rr * Math.sin(phi) * Math.cos(theta);
    pos[sIdx * 3 + 1] = Math.abs(rr * Math.cos(phi)) * 0.72 + 2.5;
    pos[sIdx * 3 + 2] = rr * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf4e4bc, size: 0.1, transparent: true, opacity: 0.88 }));
  scene.add(stars);

  // Drifting atmosphere clouds
  var cnv = document.createElement("canvas");
  cnv.width = cnv.height = 128;
  var cx = cnv.getContext("2d");
  var g = cx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, "rgba(216,225,245,.42)");
  g.addColorStop(0.5, "rgba(155,175,210,.16)");
  g.addColorStop(1, "rgba(155,175,210,0)");
  cx.fillStyle = g;
  cx.fillRect(0, 0, 128, 128);
  var cloudTex = new THREE.CanvasTexture(cnv);
  var clouds = [];
  for (var cIdx = 0; cIdx < 7; cIdx++) {
    var sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.45 + Math.random() * 0.25, depthWrite: false })
    );
    sp.scale.set(9 + Math.random() * 8, 3.2 + Math.random() * 2.5, 1);
    sp.position.set((Math.random() * 2 - 1) * 26, 5.8 + Math.random() * 3.8, -8 - Math.random() * 12);
    sp.userData = { v: 0.25 + Math.random() * 0.3 };
    scene.add(sp);
    clouds.push(sp);
  }

  // Soaring dusk birds
  var birds = [];
  for (var bIdx = 0; bIdx < 4; bIdx++) {
    var grp = new THREE.Group();
    var wingMat = new THREE.MeshBasicMaterial({ color: 0x0c111f });
    var wl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.08), wingMat);
    wl.position.x = -0.21;
    var wr = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.08), wingMat);
    wr.position.x = 0.21;
    grp.add(wl);
    grp.add(wr);
    grp.userData = { l: wl, r: wr, x: -28 - Math.random() * 18, y: 4.5 + Math.random() * 3.2, z: -4 - Math.random() * 6, v: 1.5 + Math.random() * 1.1 };
    scene.add(grp);
    birds.push(grp);
  }

  // Orbiting champagne-gold particles
  var orbs = [];
  for (var oIdx = 0; oIdx < 10; oIdx++) {
    var o = new THREE.Mesh(
      new THREE.SphereGeometry(0.065 + Math.random() * 0.055, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4d898, emissive: 0xd8c08a, emissiveIntensity: 2.0, transparent: true, opacity: 0.85 })
    );
    o.userData = { r: 3.6 + Math.random() * 3.2, s: 0.14 + Math.random() * 0.26, h: Math.random() * Math.PI * 2, y: 0.6 + Math.random() * 3.5 };
    scene.add(o);
    orbs.push(o);
  }

  // Interactive camera & orbit controls
  var mx = 0,
    my = 0;
  var dragging = false,
    lastX = 0,
    lastY = 0;
  var spin = 0.42,
    velX = 0,
    targetPitch = 0.14,
    pitch = 0.14;
  var zoomRadius = 12.2,
    targetZoom = 12.2;
  var twilightMode = false;

  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", function (e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.style.cursor = "grabbing";
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });

  window.addEventListener("pointermove", function (e) {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
    if (dragging) {
      velX = (e.clientX - lastX) * 0.006;
      spin += velX;
      targetPitch = Math.max(-0.22, Math.min(0.65, targetPitch + (e.clientY - lastY) * 0.0038));
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  function stopDrag() {
    dragging = false;
    canvas.style.cursor = "grab";
  }
  window.addEventListener("pointerup", stopDrag);
  window.addEventListener("pointercancel", stopDrag);

  canvas.addEventListener("dblclick", function () {
    spin = 0.42;
    targetPitch = 0.14;
    targetZoom = 12.2;
  });

  canvas.addEventListener(
    "wheel",
    function (e) {
      if (!e.shiftKey && !e.ctrlKey) return;
      e.preventDefault();
      targetZoom = Math.max(7.8, Math.min(18.5, targetZoom + e.deltaY * 0.008));
    },
    { passive: false }
  );

  window.addEventListener(
    "scroll",
    function () {
      camera.userData.scroll = Math.min(window.scrollY / 520, 2.2);
    },
    { passive: true }
  );

  // HUD Preset & Lighting Controls
  if (stage) {
    stage.querySelectorAll("[data-scene-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var preset = btn.getAttribute("data-scene-preset");
        stage.querySelectorAll("[data-scene-preset]").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        if (preset === "orbit") {
          spin = 0.45;
          targetPitch = 0.14;
          targetZoom = 12.2;
        } else if (preset === "front") {
          spin = 0.0;
          targetPitch = 0.04;
          targetZoom = 10.0;
        } else if (preset === "aerial") {
          spin = -0.58;
          targetPitch = 0.48;
          targetZoom = 13.6;
        }
      });
    });

    var zoomIn = stage.querySelector("[data-scene-zoom='in']");
    var zoomOut = stage.querySelector("[data-scene-zoom='out']");
    var replayBtn = stage.querySelector("[data-scene-replay]");
    var moodBtn = stage.querySelector("[data-scene-mood]");

    if (zoomIn) zoomIn.addEventListener("click", function () { targetZoom = Math.max(7.8, targetZoom - 1.4); });
    if (zoomOut) zoomOut.addEventListener("click", function () { targetZoom = Math.min(18.5, targetZoom + 1.4); });
    if (replayBtn) replayBtn.addEventListener("click", function () {
      resetIntro();
    });
    if (moodBtn) {
      moodBtn.addEventListener("click", function () {
        twilightMode = !twilightMode;
        if (twilightMode) {
          scene.fog.color.setHex(0x162447);
          ambient.intensity = 1.6;
          keyLight.color.setHex(0xbfd8ff);
          keyLight.intensity = 0.95;
          warm.intensity = 1.65;
          moodBtn.textContent = "Dusk Glow";
        } else {
          scene.fog.color.setHex(0x0c1324);
          ambient.intensity = 1.15;
          keyLight.color.setHex(0xffe1b0);
          keyLight.intensity = 0.65;
          warm.intensity = 2.5;
          moodBtn.textContent = "Twilight";
        }
      });
    }
  }

  function resize() {
    var w = canvas.clientWidth || (stage ? stage.clientWidth : 640) || 640;
    var h = canvas.clientHeight || (stage ? stage.clientHeight : 460) || 460;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  var easeOut = function (x) { return 1 - Math.pow(1 - x, 3); };
  var INTRO = 2.6;
  var t = 0;
  resetIntro();

  (function loop() {
    requestAnimationFrame(loop);
    t += 0.016;

    pieces.forEach(function (pair) {
      var m = pair[0];
      var u = m.userData;
      if (reduced) {
        m.position.y = u.homeY;
        m.scale.setScalar(1);
        return;
      }
      var p = Math.min(1, Math.max(0, (t - 0.1 - u.delay) / 0.95));
      var e = easeOut(p);
      m.position.y = u.homeY + (1 - e) * 8.5;
      m.scale.setScalar(Math.max(0.001, e));
      if (m !== roofTrim && m !== roofTrim2 && m !== upperTrim) {
        m.rotation.x = u.rx * (1 - e);
      }
    });

    if (t > INTRO && !reduced) {
      if (!dragging) {
        spin += 0.0024 + velX;
        velX *= 0.93;
      }
      house.rotation.y = spin;
      house.position.y = Math.sin(t * 0.85) * 0.14;
      house.rotation.x = Math.sin(t * 0.45) * 0.015;
    } else if (dragging) {
      house.rotation.y = spin;
    }

    pitch += (targetPitch - pitch) * 0.08;
    zoomRadius += (targetZoom - zoomRadius) * 0.09;

    var camE = reduced ? 1 : Math.min(1, t / INTRO);
    var ce = easeOut(camE);
    var swayX = reduced ? 0 : Math.sin(t * 0.16) * 0.9;
    var camY = 1.6 + pitch * 8.5 + (reduced ? 0 : Math.sin(t * 0.5) * 0.18) - my * 1.1;
    var targetCamX = swayX + mx * 1.8;
    var targetCamZ = zoomRadius - (camera.userData.scroll || 0) * 0.6;

    camera.position.set(
      14 + (targetCamX - 14) * ce,
      6.5 + (camY - 6.5) * ce,
      21 + (targetCamZ - 21) * ce
    );
    camera.lookAt(0, 0.55, 0);

    warm.intensity = (twilightMode ? 1.65 : 2.35) + Math.sin(t * 2.2) * 0.3;
    goldLight.position.set(Math.sin(t * 0.32) * 8, 5, Math.cos(t * 0.32) * 8);

    wins.forEach(function (wMesh, idx) {
      wMesh.material.emissiveIntensity = 1.25 + Math.sin(t * 1.4 + idx * 1.3) * 0.4;
    });
    pool.material.emissiveIntensity = 0.55 + Math.sin(t * 1.25) * 0.22;
    stars.rotation.y += 0.0003;
    stars.material.opacity = 0.72 + Math.sin(t * 1.6) * 0.18;

    clouds.forEach(function (c) {
      c.position.x += c.userData.v * 0.016;
      if (c.position.x > 30) c.position.x = -30;
    });

    birds.forEach(function (b) {
      var u = b.userData;
      u.x += u.v * 0.016;
      if (u.x > 32) u.x = -32;
      b.position.set(u.x, u.y + Math.sin(t * 2 + u.z) * 0.15, u.z);
      var f = Math.sin(t * 9) * 0.52;
      u.l.rotation.z = f;
      u.r.rotation.z = -f;
    });

    orbs.forEach(function (o) {
      var u = o.userData;
      u.h += 0.0028 * u.s * 10;
      o.position.set(Math.cos(u.h) * u.r, u.y + Math.sin(t * 0.8 + u.r) * 0.28, Math.sin(u.h) * u.r);
      o.material.opacity = 0.5 + Math.sin(t * 2 + u.r) * 0.32;
    });

    water.position.y = -3.95 + Math.sin(t * 0.7) * 0.05;
    renderer.render(scene, camera);
  })();
})();
