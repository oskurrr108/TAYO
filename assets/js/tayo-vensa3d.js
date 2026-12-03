/**
 * TAYO Finance Brokers — Vensa One Architectural 3D WebGL Engine (Three.js r128)
 * Renders an interactive stepped architectural glass tower & modern podium complex
 * with crimson rim lighting, white CAD wireframe transitions synced with scroll,
 * 3D isometric axes markers, pointer orbit/parallax, and camera presets.
 */
(function () {
  'use strict';

  if (typeof THREE === 'undefined') return;

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  function initVensa3D(stage) {
    var canvas = stage.querySelector('#vensa-canvas');
    if (!canvas) return null;

    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#0b0b0e', 0.017);

    var camera = new THREE.PerspectiveCamera(40, window.innerWidth / Math.max(1, window.innerHeight), 0.2, 180);

    /* --- Lighting (Moody Crimson Rim + Cool Fill) --- */
    var ambient = new THREE.AmbientLight('#261a1c', 0.75);
    scene.add(ambient);

    var crimsonSpot = new THREE.DirectionalLight('#e1011a', 3.2);
    crimsonSpot.position.set(16, 22, 14);
    scene.add(crimsonSpot);

    var whiteRim = new THREE.DirectionalLight('#d8e2ee', 1.45);
    whiteRim.position.set(-18, 26, -12);
    scene.add(whiteRim);

    var podiumGlow = new THREE.PointLight('#ff2942', 4.5, 24, 1.5);
    podiumGlow.position.set(0, 4.2, 6.2);
    scene.add(podiumGlow);

    /* --- Materials --- */
    var solidMats = [];
    var wireMats = [];
    var redLineMat = new THREE.LineBasicMaterial({ color: '#e1011a', transparent: true, opacity: 0.92 });
    var whiteEdgeMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22 });
    wireMats.push(whiteEdgeMat);

    function mkSolidMat(color, metal, rough, opacity) {
      var m = new THREE.MeshStandardMaterial({
        color: color,
        metalness: metal,
        roughness: rough,
        transparent: opacity < 1,
        opacity: opacity
      });
      m.userData.baseOpacity = opacity;
      solidMats.push(m);
      return m;
    }

    var matCharcoalSlab = mkSolidMat('#16161a', 0.55, 0.42, 1.0);
    var matSmokedGlass = mkSolidMat('#0e0f13', 0.85, 0.14, 0.88);
    var matCrimsonMetal = mkSolidMat('#420911', 0.72, 0.3, 1.0);

    var rootGroup = new THREE.Group();
    scene.add(rootGroup);

    /* Subtle Ground Isometric Reference Grid */
    var grid = new THREE.GridHelper(64, 32, '#4a1219', '#1b1416');
    grid.position.y = -0.02;
    rootGroup.add(grid);

    function addVolume(w, h, d, mat, x, y, z, edgeMode) {
      var geo = new THREE.BoxGeometry(w, h, d);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      rootGroup.add(mesh);

      if (edgeMode !== 'none') {
        var edges = new THREE.EdgesGeometry(geo);
        var line = new THREE.LineSegments(edges, edgeMode === 'crimson' ? redLineMat : whiteEdgeMat);
        line.position.copy(mesh.position);
        rootGroup.add(line);
      }
      return mesh;
    }

    /* --- 1. Multi-Level Raised Architectural Podium --- */
    addVolume(15.5, 0.55, 11.2, matCharcoalSlab, 0, 0.28, 0, 'white');
    addVolume(13.8, 1.4, 9.6, matSmokedGlass, 0, 1.25, 0, 'white');
    addVolume(14.4, 0.32, 10.2, matCharcoalSlab, 0, 2.1, 0, 'crimson');
    addVolume(12.2, 2.2, 8.2, matSmokedGlass, -0.4, 3.35, -0.2, 'white');
    addVolume(13.2, 0.36, 9.0, matCharcoalSlab, -0.2, 4.62, -0.2, 'white');

    /* --- 2. Three Stepped Architectural Volumes (Signature Vensa Tower Geometry) --- */
    for (var fl = 0; fl < 16; fl++) {
      var fy = 5.15 + fl * 1.15;
      addVolume(8.8, 0.16, 6.4, matCharcoalSlab, 0.6, fy, -0.4, fl % 3 === 0 ? 'white' : 'none');
      addVolume(8.4, 0.92, 6.0, matSmokedGlass, 0.6, fy + 0.52, -0.4, fl % 4 === 0 ? 'white' : 'none');
    }

    /* Upper Terraced Setback Crown */
    for (var uc = 0; uc < 6; uc++) {
      var uy = 23.6 + uc * 1.15;
      addVolume(6.4, 0.18, 5.2, matCharcoalSlab, 1.4, uy, -0.8, 'white');
      addVolume(6.0, 0.9, 4.8, matSmokedGlass, 1.4, uy + 0.5, -0.8, uc === 5 ? 'white' : 'none');
    }

    /* Luminous Crown Structural Light Frame Frames (White & Crimson Vertical Fins) */
    var crownFinMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    addVolume(0.08, 29.8, 0.08, crownFinMat, 4.75, 15.0, 2.45, 'none');
    addVolume(0.08, 29.8, 0.08, crownFinMat, -3.55, 15.0, 2.45, 'none');
    addVolume(0.08, 26.5, 0.08, matCrimsonMetal, 4.55, 13.4, -3.45, 'crimson');
    addVolume(8.35, 0.08, 0.08, crownFinMat, 0.6, 29.9, 2.45, 'none');
    addVolume(6.1, 0.08, 0.08, crownFinMat, 1.4, 30.8, 1.6, 'none');

    /* Terraced Residential Villa Cantilever Wing attached to Podium */
    addVolume(6.8, 2.4, 5.4, matCharcoalSlab, -5.6, 5.9, 1.4, 'white');
    addVolume(6.4, 0.22, 5.2, matCrimsonMetal, -5.6, 7.25, 1.4, 'crimson');

    /* --- 3. 3D Isometric Gimbal Triads (Vensa Signature Red Coordinate Axes) --- */
    function makeTriad(x, y, z, scale) {
      var tg = new THREE.Group();
      tg.position.set(x, y, z);
      var len = 1.1 * (scale || 1);
      var axGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, len, 0),
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(-len * 0.85, -len * 0.45, 0),
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(len * 0.85, -len * 0.45, 0)
      ]);
      var triad = new THREE.LineSegments(axGeo, redLineMat);
      tg.add(triad);
      rootGroup.add(tg);
      return tg;
    }

    var triads = [
      makeTriad(-3.6, 4.8, 4.2, 1.0),
      makeTriad(4.9, 14.5, 2.6, 0.85),
      makeTriad(-8.8, 7.5, 3.8, 0.9)
    ];

    /* --- Camera Presets & Scroll Choreography --- */
    var MODE_PRESETS = {
      solid: { pos: [14.5, 19.5, 21.0], look: [0.4, 14.0, 0.0], wireOpacity: 0.24, solidOpacity: 1.0, crimsonInt: 3.4 },
      wire:  { pos: [17.5, 11.2, 19.0], look: [0.0, 12.2, 0.0], wireOpacity: 0.88, solidOpacity: 0.25, crimsonInt: 2.2 },
      podium:{ pos: [-11.5, 6.2, 17.5], look: [-1.2, 4.5, 0.4], wireOpacity: 0.65, solidOpacity: 0.68, crimsonInt: 3.8 }
    };

    var activeMode = 'auto';
    var autoOrbit = true;
    var scrollProg = 0;
    var userYaw = 0, userPitch = 0, zoomDelta = 0;
    var pointerX = 0, pointerY = 0;
    var smoothPX = 0, smoothPY = 0;

    var curPos = new THREE.Vector3(14.5, 19.5, 21.0);
    var curLook = new THREE.Vector3(0.4, 14.0, 0.0);

    /* UI Controls inside Dock */
    var dockBtns = Array.prototype.slice.call(document.querySelectorAll('[data-v3d-mode]'));
    var orbitBtn = document.querySelector('[data-v3d-orbit]');
    var zIn = document.querySelector('[data-v3d-zoom="in"]');
    var zOut = document.querySelector('[data-v3d-zoom="out"]');

    function syncDock() {
      dockBtns.forEach(function (b) {
        var act = b.getAttribute('data-v3d-mode') === activeMode;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      if (orbitBtn) orbitBtn.setAttribute('aria-pressed', autoOrbit ? 'true' : 'false');
    }

    dockBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        activeMode = b.getAttribute('data-v3d-mode');
        if (activeMode !== 'auto') autoOrbit = false;
        syncDock();
      });
    });
    if (orbitBtn) {
      orbitBtn.addEventListener('click', function () {
        autoOrbit = !autoOrbit;
        syncDock();
      });
    }
    if (zIn) zIn.addEventListener('click', function () { zoomDelta = clamp(zoomDelta - 2.0, -7, 9); });
    if (zOut) zOut.addEventListener('click', function () { zoomDelta = clamp(zoomDelta + 2.0, -7, 9); });

    /* Drag Orbit inside Canvas */
    var dragging = false, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      dragging = true; lx = e.clientX; ly = e.clientY;
      autoOrbit = false;
      stage.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      syncDock();
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) {
        pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
        return;
      }
      var dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      userYaw = clamp(userYaw - dx * 0.005, -2.4, 2.4);
      userPitch = clamp(userPitch - dy * 0.003, -0.45, 0.55);
    }, { passive: true });
    window.addEventListener('pointerup', function () {
      dragging = false;
      stage.classList.remove('is-dragging');
    });

    function onScroll() {
      var doc = document.documentElement;
      var maxS = Math.max(1, doc.scrollHeight - window.innerHeight);
      scrollProg = clamp(window.scrollY / maxS, 0, 1);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    });

    syncDock();
    var startT = performance.now();
    var prevT = startT;

    function animate(now) {
      requestAnimationFrame(animate);
      var dt = Math.min(0.05, Math.max(0.001, (now - prevT) / 1000));
      prevT = now;
      var t = (now - startT) * 0.001;

      var targetPos, targetLook, targetWireOp, targetSolidScale, targetCrimInt;

      if (activeMode === 'auto') {
        /* Scroll drives dramatic Vensa transformation: Dusk Solid -> Luminous White Wireframe -> Podium */
        var s = scrollProg;
        if (s < 0.45) {
          var k1 = s / 0.45;
          targetPos = new THREE.Vector3(lerp(14.5, 17.5, k1), lerp(19.5, 11.2, k1), lerp(21.0, 19.0, k1));
          targetLook = new THREE.Vector3(lerp(0.4, 0.0, k1), lerp(14.0, 12.2, k1), 0.0);
          targetWireOp = lerp(0.22, 0.86, k1);
          targetSolidScale = lerp(1.0, 0.25, k1);
          targetCrimInt = lerp(3.4, 2.2, k1);
        } else {
          var k2 = (s - 0.45) / 0.55;
          targetPos = new THREE.Vector3(lerp(17.5, -11.5, k2), lerp(11.2, 6.2, k2), lerp(19.0, 17.5, k2));
          targetLook = new THREE.Vector3(lerp(0.0, -1.2, k2), lerp(12.2, 4.5, k2), lerp(0.0, 0.4, k2));
          targetWireOp = lerp(0.86, 0.68, k2);
          targetSolidScale = lerp(0.25, 0.65, k2);
          targetCrimInt = lerp(2.2, 3.8, k2);
        }
      } else {
        var p = MODE_PRESETS[activeMode] || MODE_PRESETS.solid;
        targetPos = new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]);
        targetLook = new THREE.Vector3(p.look[0], p.look[1], p.look[2]);
        targetWireOp = p.wireOpacity;
        targetSolidScale = p.solidOpacity;
        targetCrimInt = p.crimsonInt;
      }

      smoothPX = lerp(smoothPX, reducedMotion ? 0 : pointerX, 0.07);
      smoothPY = lerp(smoothPY, reducedMotion ? 0 : pointerY, 0.07);

      var offset = targetPos.clone().sub(targetLook);
      if (zoomDelta !== 0) offset.setLength(clamp(offset.length() + zoomDelta, 8, 42));

      var orbitAngle = userYaw + smoothPX * 0.09 + (autoOrbit && !reducedMotion ? t * 0.09 : 0);
      var ca = Math.cos(orbitAngle), sa = Math.sin(orbitAngle);
      var ox = offset.x * ca + offset.z * sa;
      var oz = -offset.x * sa + offset.z * ca;
      offset.x = ox; offset.z = oz;
      offset.y = clamp(offset.y + userPitch * 9.0 + smoothPY * 1.1, 2.0, 32.0);

      var destCam = targetLook.clone().add(offset);
      var dLerp = reducedMotion ? 1 : 1 - Math.exp(-4.0 * dt);
      curPos.lerp(destCam, dLerp);
      curLook.lerp(targetLook, dLerp);

      camera.position.copy(curPos);
      camera.lookAt(curLook);

      whiteEdgeMat.opacity = lerp(whiteEdgeMat.opacity, targetWireOp, dLerp);
      crimsonSpot.intensity = lerp(crimsonSpot.intensity, targetCrimInt, dLerp);
      solidMats.forEach(function (m) {
        m.transparent = true;
        m.opacity = lerp(m.opacity, m.userData.baseOpacity * targetSolidScale, dLerp);
      });

      if (!reducedMotion) {
        triads.forEach(function (tr, i) {
          tr.rotation.y = t * (0.4 + i * 0.15);
        });
      }

      renderer.render(scene, camera);
    }

    requestAnimationFrame(animate);

    window.TAYO_VENSA_3D = {
      setMode: function (m) { activeMode = m; syncDock(); },
      getMode: function () { return activeMode; }
    };
    return window.TAYO_VENSA_3D;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var st = document.getElementById('vensa-stage');
    if (st) initVensa3D(st);
  });
})();
