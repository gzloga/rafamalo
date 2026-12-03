import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js";
import { AMP_OBSTACLES, ARENA_HALF_X, ARENA_HALF_Z, GIRL_TYPES } from "./config.js";

const SHARED_GEO = {
  leg: new THREE.CylinderGeometry(0.14, 0.12, 0.72, 10),
  head: new THREE.SphereGeometry(0.36, 16, 14),
  eye: new THREE.SphereGeometry(0.052, 8, 8),
  arm: new THREE.CylinderGeometry(0.1, 0.09, 0.62, 8),
  ring: new THREE.RingGeometry(0.95, 1.16, 28),
  contactShadow: new THREE.CircleGeometry(0.72, 18),
};

const CONTACT_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x04020a,
  transparent: true,
  opacity: 0.44,
  depthWrite: false,
});

function addContactShadow(root, scale = 1) {
  const s = new THREE.Mesh(SHARED_GEO.contactShadow, CONTACT_SHADOW_MAT);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.025;
  s.scale.setScalar(scale);
  root.add(s);
}

function makeIconTexture(text, color, glow = color) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  g.font = "bold 76px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = glow;
  g.shadowBlur = 18;
  g.fillStyle = color;
  g.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createIconTextures() {
  return {
    heart: makeIconTexture("♥", "#ff4da6", "#ff2e93"),
    charm: makeIconTexture("💕", "#ff77bb", "#ff2e93"),
    note1: makeIconTexture("♪", "#00f0ff", "#00f0ff"),
    note2: makeIconTexture("♫", "#ff2e93", "#ff2e93"),
    star: makeIconTexture("★", "#ffd13b", "#ffd13b"),
    stun: makeIconTexture("💫", "#00f0ff", "#00f0ff"),
    cam: makeIconTexture("📸", "#ffd13b", "#ffffff"),
  };
}

export function createFloorTexture(venue) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = venue.floorBase;
  g.fillRect(0, 0, 256, 256);

  g.strokeStyle = venue.floorGridA;
  g.lineWidth = 3;
  g.strokeRect(2, 2, 252, 252);

  g.strokeStyle = venue.floorGridB;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(128, 256);
  g.moveTo(0, 128);
  g.lineTo(256, 128);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 8);
  return tex;
}

export function buildVenueEnvironment(scene, venue, quality) {
  const envGroup = new THREE.Group();
  const disposables = [];
  const eqMeshes = [];
  const spotlightCones = [];
  const ampSpeakerGroups = [];

  const track = (res) => {
    disposables.push(res);
    return res;
  };

  scene.background = new THREE.Color(venue.skyColor);
  scene.fog = new THREE.FogExp2(venue.fogColor, 0.0155);

  const stageLightL = new THREE.PointLight(venue.lightL, 28, 38, 1.5);
  stageLightL.position.set(-11, 6.8, -16);
  envGroup.add(stageLightL);

  const stageLightR = new THREE.PointLight(venue.lightR, 28, 38, 1.5);
  stageLightR.position.set(11, 6.8, -16);
  envGroup.add(stageLightR);

  // Floor
  const floorTex = track(createFloorTexture(venue));
  const floorGeo = track(new THREE.PlaneGeometry(54, 42));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.44,
      metalness: 0.25,
    })
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = quality === "high";
  envGroup.add(floor);

  // Perimeter Neon Rails
  const railMatA = track(
    new THREE.MeshStandardMaterial({
      color: venue.lightR,
      emissive: venue.lightR,
      emissiveIntensity: 0.85,
    })
  );
  const railMatB = track(
    new THREE.MeshStandardMaterial({
      color: venue.lightL,
      emissive: venue.lightL,
      emissiveIntensity: 0.85,
    })
  );
  const railHGeo = track(new THREE.BoxGeometry(ARENA_HALF_X * 2 + 0.6, 0.34, 0.34));
  const railVGeo = track(new THREE.BoxGeometry(0.34, 0.34, ARENA_HALF_Z * 2 + 0.6));

  const rN = new THREE.Mesh(railHGeo, railMatB);
  rN.position.set(0, 0.22, -ARENA_HALF_Z - 0.3);
  const rS = new THREE.Mesh(railHGeo, railMatA);
  rS.position.set(0, 0.22, ARENA_HALF_Z + 0.3);
  const rW = new THREE.Mesh(railVGeo, railMatA);
  rW.position.set(-ARENA_HALF_X - 0.3, 0.22, 0);
  const rE = new THREE.Mesh(railVGeo, railMatB);
  rE.position.set(ARENA_HALF_X + 0.3, 0.22, 0);
  envGroup.add(rN, rS, rW, rE);

  // Concert Stage (North)
  const stageDeckGeo = track(new THREE.BoxGeometry(36, 1.4, 5.5));
  const stageDeckMat = track(new THREE.MeshStandardMaterial({ color: 0x180d30, roughness: 0.5, metalness: 0.3 }));
  const stageDeck = new THREE.Mesh(stageDeckGeo, stageDeckMat);
  stageDeck.position.set(0, 0.7, -19.8);
  stageDeck.receiveShadow = quality === "high";
  envGroup.add(stageDeck);

  const stageTrimGeo = track(new THREE.BoxGeometry(36.2, 0.22, 0.3));
  const stageTrim = new THREE.Mesh(stageTrimGeo, railMatB);
  stageTrim.position.set(0, 1.4, -17.1);
  envGroup.add(stageTrim);

  // Truss
  const trussMat = track(new THREE.MeshStandardMaterial({ color: 0x352c54, metalness: 0.72, roughness: 0.35 }));
  const pillarGeo = track(new THREE.BoxGeometry(0.65, 11, 0.65));
  for (const tx of [-17.2, 17.2]) {
    const p = new THREE.Mesh(pillarGeo, trussMat);
    p.position.set(tx, 5.5, -18.2);
    envGroup.add(p);
  }
  const topBarGeo = track(new THREE.BoxGeometry(35.2, 0.55, 0.65));
  const topBar = new THREE.Mesh(topBarGeo, trussMat);
  topBar.position.set(0, 10.8, -18.2);
  envGroup.add(topBar);

  // 16 Equalizer 3D Pillars
  const eqGeo = track(new THREE.BoxGeometry(1.4, 1, 0.9));
  for (let i = 0; i < 16; i++) {
    const col = i % 2 === 0 ? venue.lightL : venue.lightR;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    const bar = new THREE.Mesh(eqGeo, mat);
    bar.position.set(-14.2 + i * 1.9, 1.9, -20.5);
    envGroup.add(bar);
    eqMeshes.push(bar);
  }

  // Spotlights (skip volumetric cones on 'low' quality for mobile battery/FPS)
  if (quality !== "low") {
    const coneGeo = track(new THREE.ConeGeometry(4.4, 21, 16, 1, true));
    coneGeo.translate(0, -10.5, 0);
    const coneDefs = [
      { x: -10, color: venue.lightL, phase: 0 },
      { x: 0, color: venue.lightR, phase: 2.1 },
      { x: 10, color: 0x9d4edd, phase: 4.2 },
    ];
    for (const cd of coneDefs) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: cd.color,
          transparent: true,
          opacity: 0.08,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const cone = new THREE.Mesh(coneGeo, mat);
      cone.position.set(cd.x, 10.6, -18.0);
      envGroup.add(cone);
      spotlightCones.push({ mesh: cone, mat, phase: cd.phase, baseColor: cd.color });
    }
  }

  // 4 Obstacles (themed by venue!)
  const cabMat = track(new THREE.MeshStandardMaterial({ color: 0x1a152a, roughness: 0.65, metalness: 0.25 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0xffd13b, emissive: 0x553b00, metalness: 0.7 }));
  const coneMat = track(new THREE.MeshStandardMaterial({ color: 0x2c2444, roughness: 0.8 }));
  const dustMat = track(new THREE.MeshStandardMaterial({ color: 0x0c0814, roughness: 0.9 }));

  const palmTrunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4d2c1a, roughness: 0.8 }));
  const palmLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x2ee59d, emissive: 0x0b5234, roughness: 0.4 }));
  const pyroMat = track(new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff3b00, emissiveIntensity: 0.8 }));

  for (const amp of AMP_OBSTACLES) {
    const group = new THREE.Group();
    group.position.set(amp.x, 0, amp.z);

    const w = amp.hx * 2;
    const d = amp.hz * 2;
    const h = 2.3;

    const boxGeo = track(new THREE.BoxGeometry(w, h, d));
    const box = new THREE.Mesh(boxGeo, cabMat);
    box.position.y = h / 2;
    box.castShadow = quality === "high";
    box.receiveShadow = quality === "high";
    group.add(box);

    const frameGeo = track(new THREE.BoxGeometry(w + 0.08, h - 0.35, 0.14));
    const frame = new THREE.Mesh(frameGeo, trimMat);
    frame.position.set(0, h / 2, d / 2 - 0.02);
    group.add(frame);

    const ledGeo = track(new THREE.BoxGeometry(w * 0.65, 0.12, 0.16));
    const led = new THREE.Mesh(ledGeo, railMatB);
    led.position.set(0, h - 0.18, d / 2 + 0.02);
    group.add(led);

    const speakers = [];
    const spRingGeo = track(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 14));
    const spCapGeo = track(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10));
    for (const sx of [-0.72, 0.72]) {
      const spGroup = new THREE.Group();
      spGroup.position.set(sx, h / 2 - 0.05, d / 2 + 0.06);
      const ring = new THREE.Mesh(spRingGeo, coneMat);
      ring.rotation.x = Math.PI / 2;
      const cap = new THREE.Mesh(spCapGeo, dustMat);
      cap.rotation.x = Math.PI / 2;
      spGroup.add(ring, cap);
      group.add(spGroup);
      speakers.push(spGroup);
    }
    ampSpeakerGroups.push(speakers);

    // Venue-specific top props
    if (venue.propType === "palms") {
      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8)), palmTrunkMat);
      trunk.position.y = h + 1.05;
      group.add(trunk);
      const leafGeo = track(new THREE.ConeGeometry(0.65, 1.5, 6));
      for (let k = 0; k < 4; k++) {
        const lf = new THREE.Mesh(leafGeo, palmLeafMat);
        const a = (k / 4) * Math.PI * 2;
        lf.position.set(Math.cos(a) * 0.55, h + 2.0, Math.sin(a) * 0.55);
        lf.rotation.z = -Math.cos(a) * 0.85;
        lf.rotation.x = Math.sin(a) * 0.85;
        group.add(lf);
      }
    } else if (venue.propType === "pyro") {
      const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.55, 1.4, 8)), pyroMat);
      flame.position.y = h + 0.72;
      group.add(flame);
    }

    envGroup.add(group);
  }

  // Stars
  const starCount = quality === "low" ? 90 : 220;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 110;
    starPos[i * 3 + 1] = 3 + Math.random() * 26;
    starPos[i * 3 + 2] = -48 + Math.random() * 76;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = track(
    new THREE.PointsMaterial({ color: 0xd8c8ff, size: 0.28, transparent: true, opacity: 0.75 })
  );
  envGroup.add(new THREE.Points(starGeo, starMat));

  scene.add(envGroup);

  return {
    group: envGroup,
    eqMeshes,
    spotlightCones,
    ampSpeakerGroups,
    stageLightL,
    stageLightR,
    dispose() {
      scene.remove(envGroup);
      for (const r of disposables) {
        if (r && typeof r.dispose === "function") r.dispose();
      }
    },
  };
}

function buildGuitarModel(guitarCfg) {
  const gGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: guitarCfg.color,
    emissive: guitarCfg.emissive,
    emissiveIntensity: 0.55,
    metalness: 0.45,
    roughness: 0.24,
  });

  if (guitarCfg.shape === "flyingv") {
    const wL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.85), bodyMat);
    wL.position.set(-0.18, 0, -0.18);
    wL.rotation.y = 0.42;
    const wR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.85), bodyMat);
    wR.position.set(0.18, 0, -0.18);
    wR.rotation.y = -0.42;
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.45), bodyMat);
    hub.position.set(0, 0, 0.12);
    gGroup.add(wL, wR, hub);
  } else if (guitarCfg.shape === "star") {
    const starBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bodyMat);
    starBody.scale.set(1.15, 0.3, 1.35);
    gGroup.add(starBody);
  } else if (guitarCfg.shape === "lespaul") {
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 14), bodyMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.13, 14), bodyMat);
    upper.position.z = 0.28;
    gGroup.add(lower, upper);
  } else {
    // Strat Sunburst (cover style)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.78), bodyMat);
    const pickguard = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.135, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x16161c, roughness: 0.4 })
    );
    pickguard.position.set(0.05, 0.005, 0.12);
    gGroup.add(body, pickguard);
  }

  const neck = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.08, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xf4d39c, roughness: 0.5 })
  );
  neck.position.set(0, 0.02, 0.82);

  const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.26), bodyMat);
  headstock.position.set(0.03, 0.02, 1.44);
  headstock.rotation.y = 0.25;

  const pickup = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.15, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.85 })
  );
  pickup.position.set(0, 0.03, 0.18);

  gGroup.add(neck, headstock, pickup);
  return { gGroup, bodyMat };
}

export function createPlayerMesh(guitarCfg, useContactShadow) {
  const root = new THREE.Group();
  if (useContactShadow) addContactShadow(root, 1.05);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xffd13b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.38, 28), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  root.add(auraRing);

  const magMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const magRing = new THREE.Mesh(new THREE.RingGeometry(1.48, 1.72, 28), magMat);
  magRing.rotation.x = -Math.PI / 2;
  magRing.position.y = 0.07;
  root.add(magRing);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Ripped blue jeans (matching cover hero)
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x3b669e, roughness: 0.78 });
  const legL = new THREE.Mesh(SHARED_GEO.leg, jeansMat);
  legL.position.set(-0.2, 0.36, 0);
  legL.castShadow = !useContactShadow;
  const legR = new THREE.Mesh(SHARED_GEO.leg, jeansMat);
  legR.position.set(0.2, 0.36, 0);
  legR.castShadow = !useContactShadow;
  bodyPivot.add(legL, legR);

  // Black leather jacket + silver chain
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e1b26, roughness: 0.45, metalness: 0.3 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.82, 0.42), jacketMat);
  torso.position.y = 1.12;
  torso.castShadow = !useContactShadow;
  bodyPivot.add(torso);

  const chain = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.03, 6, 14, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd9e0f0, metalness: 0.85, roughness: 0.2 })
  );
  chain.position.set(0, 1.44, 0.22);
  chain.rotation.z = Math.PI;
  bodyPivot.add(chain);

  // Head & tousled brown hair (like the cover)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c7aa, roughness: 0.65 });
  const head = new THREE.Mesh(SHARED_GEO.head, skinMat);
  head.position.y = 1.84;
  head.castShadow = !useContactShadow;
  bodyPivot.add(head);

  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b2a19, roughness: 0.6 });
  const spikeGeo = new THREE.ConeGeometry(0.15, 0.38, 7);
  const spikes = [
    { x: 0, y: 2.21, z: 0, rx: 0, rz: 0 },
    { x: -0.2, y: 2.14, z: 0.04, rx: 0.2, rz: 0.45 },
    { x: 0.2, y: 2.14, z: 0.04, rx: 0.2, rz: -0.45 },
    { x: 0, y: 2.12, z: -0.18, rx: -0.5, rz: 0 },
    { x: 0, y: 2.1, z: 0.18, rx: 0.4, rz: 0 },
  ];
  for (const s of spikes) {
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(s.x, s.y, s.z);
    sp.rotation.set(s.rx, 0, s.rz);
    bodyPivot.add(sp);
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1b1020 });
  const eyeL = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  eyeL.position.set(-0.12, 1.86, 0.32);
  const eyeR = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  eyeR.position.set(0.12, 1.86, 0.32);
  bodyPivot.add(eyeL, eyeR);

  // Guitar
  const { gGroup: guitarGroup, bodyMat: guitarBodyMat } = buildGuitarModel(guitarCfg);
  guitarGroup.position.set(0.24, 1.05, 0.34);
  guitarGroup.rotation.set(0.22, -0.22, -0.32);
  bodyPivot.add(guitarGroup);

  return {
    root,
    bodyPivot,
    legL,
    legR,
    guitarGroup,
    guitarBodyMat,
    auraRing,
    auraMat,
    magRing,
    magMat,
  };
}

export function createGirlMesh(typeKey, hairColor, hairStyle, useContactShadow, iconTextures) {
  const cfg = GIRL_TYPES[typeKey];
  const root = new THREE.Group();
  if (useContactShadow) addContactShadow(root, 0.9);

  const charmMat = new THREE.MeshBasicMaterial({
    color: 0xff4da6,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const charmRing = new THREE.Mesh(SHARED_GEO.ring, charmMat);
  charmRing.rotation.x = -Math.PI / 2;
  charmRing.position.y = 0.06;
  root.add(charmRing);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe0cc, roughness: 0.65 });
  const legL = new THREE.Mesh(SHARED_GEO.leg, skinMat);
  legL.position.set(-0.16, 0.34, 0);
  legL.castShadow = !useContactShadow;
  const legR = new THREE.Mesh(SHARED_GEO.leg, skinMat);
  legR.position.set(0.16, 0.34, 0);
  legR.castShadow = !useContactShadow;
  bodyPivot.add(legL, legR);

  const dressMat = new THREE.MeshStandardMaterial({
    color: cfg.dress,
    emissive: cfg.dress,
    emissiveIntensity: typeKey === "vip" ? 0.36 : 0.18,
    roughness: 0.35,
  });
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 12), dressMat);
  skirt.position.y = 0.86;
  skirt.castShadow = !useContactShadow;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.42, 10), dressMat);
  top.position.y = 1.24;
  bodyPivot.add(skirt, top);

  const armL = new THREE.Mesh(SHARED_GEO.arm, skinMat);
  armL.position.set(-0.32, 1.12, 0);
  armL.rotation.z = 0.35;
  const armR = new THREE.Mesh(SHARED_GEO.arm, skinMat);
  armR.position.set(0.32, 1.12, 0);
  armR.rotation.z = -0.35;
  bodyPivot.add(armL, armR);

  const head = new THREE.Mesh(SHARED_GEO.head, skinMat);
  head.position.y = 1.74;
  head.castShadow = !useContactShadow;
  bodyPivot.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a0e26 });
  const eyeL = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  eyeL.position.set(-0.12, 1.76, 0.31);
  const eyeR = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  eyeR.position.set(0.12, 1.76, 0.31);
  bodyPivot.add(eyeL, eyeR);

  // Glasses for indie girl (cover girl!)
  if (typeKey === "indie") {
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x111118 });
    const gL = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 12), glassMat);
    gL.position.set(-0.12, 1.76, 0.35);
    const gR = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 12), glassMat);
    gR.position.set(0.12, 1.76, 0.35);
    bodyPivot.add(gL, gR);
  }

  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.55 });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.385, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.y = 1.77;
  hairCap.rotation.x = -0.2;
  bodyPivot.add(hairCap);

  if (hairStyle === "long") {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.22), hairMat);
    backHair.position.set(0, 1.48, -0.25);
    bodyPivot.add(backHair);
  } else if (hairStyle === "ponytail") {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 9), hairMat);
    tail.position.set(0, 1.56, -0.44);
    tail.rotation.x = 0.55;
    bodyPivot.add(tail);
  } else {
    const puffL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), hairMat);
    puffL.position.set(-0.28, 1.62, -0.15);
    const puffR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), hairMat);
    puffR.position.set(0.28, 1.62, -0.15);
    bodyPivot.add(puffL, puffR);
  }

  let crown = null;
  if (typeKey === "vip") {
    crown = new THREE.Group();
    crown.position.y = 2.2;
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffd13b,
      emissive: 0xff9900,
      emissiveIntensity: 0.6,
      metalness: 0.7,
    });
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 8), crownMat));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), crownMat);
      pt.position.set(Math.cos(a) * 0.17, 0.14, Math.sin(a) * 0.17);
      crown.add(pt);
    }
    bodyPivot.add(crown);
  } else if (typeKey === "diva" || typeKey === "shy") {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.035, 8, 18),
      new THREE.MeshBasicMaterial({ color: typeKey === "diva" ? 0x00f0ff : 0x2ee59d })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.24;
    bodyPivot.add(halo);
    crown = halo;
  }

  const heartSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: iconTextures.charm, transparent: true, depthWrite: false })
  );
  heartSprite.scale.set(0.85, 0.85, 1);
  heartSprite.position.y = 2.65;
  heartSprite.visible = false;
  root.add(heartSprite);

  return { root, bodyPivot, legL, legR, charmRing, charmMat, heartSprite, crown };
}

export function createBouncerMesh(useContactShadow, iconTextures) {
  const root = new THREE.Group();
  if (useContactShadow) addContactShadow(root, 1.05);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x161722, roughness: 0.65 });
  const legL = new THREE.Mesh(SHARED_GEO.leg, suitMat);
  legL.position.set(-0.22, 0.36, 0);
  const legR = new THREE.Mesh(SHARED_GEO.leg, suitMat);
  legR.position.set(0.22, 0.36, 0);
  bodyPivot.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.52), suitMat);
  torso.position.y = 1.16;
  torso.castShadow = !useContactShadow;
  bodyPivot.add(torso);

  const tie = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.5, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xff3b55, emissive: 0x660011 })
  );
  tie.position.set(0, 1.24, 0.27);
  bodyPivot.add(tie);

  const head = new THREE.Mesh(SHARED_GEO.head, new THREE.MeshStandardMaterial({ color: 0xeec0a0, roughness: 0.7 }));
  head.position.y = 1.92;
  bodyPivot.add(head);

  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.13, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x050508, metalness: 0.8, roughness: 0.2 })
  );
  shades.position.set(0, 1.95, 0.32);
  bodyPivot.add(shades);

  const baton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.7, 8),
    new THREE.MeshStandardMaterial({ color: 0xff4757, emissive: 0xff2233, emissiveIntensity: 0.75 })
  );
  baton.position.set(0.56, 1.1, 0.3);
  baton.rotation.x = Math.PI / 3;
  bodyPivot.add(baton);

  const stunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: iconTextures.stun, transparent: true, depthWrite: false })
  );
  stunSprite.scale.set(0.9, 0.9, 1);
  stunSprite.position.y = 2.65;
  stunSprite.visible = false;
  root.add(stunSprite);

  return { root, bodyPivot, legL, legR, stunSprite };
}

export function createPaparazziMesh(useContactShadow, iconTextures) {
  const root = new THREE.Group();
  if (useContactShadow) addContactShadow(root, 0.95);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const vestMat = new THREE.MeshStandardMaterial({ color: 0x2c3448, roughness: 0.6 });
  const legL = new THREE.Mesh(SHARED_GEO.leg, vestMat);
  legL.position.set(-0.18, 0.36, 0);
  const legR = new THREE.Mesh(SHARED_GEO.leg, vestMat);
  legR.position.set(0.18, 0.36, 0);
  bodyPivot.add(legL, legR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.84, 0.44), vestMat);
  torso.position.y = 1.14;
  bodyPivot.add(torso);

  const head = new THREE.Mesh(SHARED_GEO.head, new THREE.MeshStandardMaterial({ color: 0xf4c7aa }));
  head.position.y = 1.84;
  bodyPivot.add(head);

  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.16, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xffd13b })
  );
  cap.position.set(0, 2.08, 0.08);
  bodyPivot.add(cap);

  // Camera
  const camBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.28, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x121216, metalness: 0.6 })
  );
  camBody.position.set(0, 1.48, 0.42);
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.7 })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.48, 0.58);
  bodyPivot.add(camBody, lens);

  // Flash Telegraph Cone on ground
  const coneGeo = new THREE.RingGeometry(0.4, 5.4, 20, 1, -0.45, 0.9);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffd13b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const flashCone = new THREE.Mesh(coneGeo, coneMat);
  flashCone.rotation.x = -Math.PI / 2;
  flashCone.rotation.z = -Math.PI / 2;
  flashCone.position.set(0, 0.09, 0);
  root.add(flashCone);

  const stunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: iconTextures.stun, transparent: true, depthWrite: false })
  );
  stunSprite.scale.set(0.9, 0.9, 1);
  stunSprite.position.y = 2.6;
  stunSprite.visible = false;
  root.add(stunSprite);

  return { root, bodyPivot, legL, legR, flashCone, coneMat, stunSprite };
}

export function createBossMesh(venueIdx, useContactShadow) {
  const root = new THREE.Group();
  if (useContactShadow) addContactShadow(root, 1.9);

  const colors = [0xff2e93, 0xff8c2b, 0xffd13b];
  const mainCol = colors[venueIdx % colors.length];

  // Hover platform
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1a0e2e,
    emissive: mainCol,
    emissiveIntensity: 0.4,
    metalness: 0.65,
    roughness: 0.25,
  });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.15, 0.45, 16), baseMat);
  platform.position.y = 0.5;
  root.add(platform);

  const ringMat = new THREE.MeshBasicMaterial({ color: mainCol, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.07, 8, 28), ringMat);
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 0.55;
  root.add(shieldRing);

  // Rival Rockstar standing on platform
  const rivalMat = new THREE.MeshStandardMaterial({ color: 0x12101c, roughness: 0.4 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.58), rivalMat);
  torso.position.y = 1.45;
  const shoulderPad = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 0.62),
    new THREE.MeshStandardMaterial({ color: mainCol, emissive: mainCol, emissiveIntensity: 0.6 })
  );
  shoulderPad.position.y = 1.92;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), new THREE.MeshStandardMaterial({ color: 0xf4c7aa }));
  head.position.y = 2.38;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: mainCol, emissive: mainCol, emissiveIntensity: 0.75 })
  );
  crown.position.y = 2.88;

  root.add(torso, shoulderPad, head, crown);
  return { root, platform, shieldRing, crown };
}

export function createPickupMesh(kind) {
  const root = new THREE.Group();
  const palette = {
    turbo: 0x00f0ff,
    magnet: 0xffd13b,
    time: 0x2ee59d,
    heart: 0xff4da6,
    fama: 0xffb830,
  };
  const color = palette[kind] || 0x00f0ff;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.86, 20),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(ring);

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.4,
  });

  let iconMesh;
  if (kind === "turbo") {
    iconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat);
  } else if (kind === "magnet") {
    iconMesh = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.14, 8, 18), mat);
  } else if (kind === "heart") {
    iconMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), mat);
  } else {
    iconMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), mat);
  }
  iconMesh.position.y = 1.05;
  root.add(iconMesh);

  return { root, iconMesh };
}
