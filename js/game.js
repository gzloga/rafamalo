import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js";
import {
  AMP_OBSTACLES,
  ARENA_HALF_X,
  ARENA_HALF_Z,
  GIRL_TYPES,
  HAIR_PALETTES,
  HAIR_STYLES,
  VENUES,
} from "./config.js";
import {
  buildVenueEnvironment,
  createBossMesh,
  createBouncerMesh,
  createGirlMesh,
  createIconTextures,
  createPaparazziMesh,
  createPickupMesh,
  createPlayerMesh,
} from "./models.js";

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function distXZ(x1, z1, x2, z2) {
  return Math.hypot(x2 - x1, z2 - z1);
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function lerpAngle(current, target, t) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

function resolveObstacleCollision(ent, radius) {
  ent.x = clamp(ent.x, -ARENA_HALF_X + radius, ARENA_HALF_X - radius);
  ent.z = clamp(ent.z, -ARENA_HALF_Z + radius, ARENA_HALF_Z - radius);

  for (const amp of AMP_OBSTACLES) {
    const minX = amp.x - amp.hx;
    const maxX = amp.x + amp.hx;
    const minZ = amp.z - amp.hz;
    const maxZ = amp.z + amp.hz;
    const cx = clamp(ent.x, minX, maxX);
    const cz = clamp(ent.z, minZ, maxZ);
    const dx = ent.x - cx;
    const dz = ent.z - cz;
    const d2 = dx * dx + dz * dz;

    if (d2 < radius * radius) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const push = radius - d;
        ent.x += (dx / d) * push;
        ent.z += (dz / d) * push;
      } else {
        const left = ent.x - minX;
        const right = maxX - ent.x;
        const top = ent.z - minZ;
        const bottom = maxZ - ent.z;
        const m = Math.min(left, right, top, bottom);
        if (m === left) ent.x = minX - radius;
        else if (m === right) ent.x = maxX + radius;
        else if (m === top) ent.z = minZ - radius;
        else ent.z = maxZ + radius;
      }
    }
  }
}

function isPointClearOfAmps(x, z, margin) {
  for (const amp of AMP_OBSTACLES) {
    if (
      x > amp.x - amp.hx - margin &&
      x < amp.x + amp.hx + margin &&
      z > amp.z - amp.hz - margin &&
      z < amp.z + amp.hz + margin
    ) {
      return false;
    }
  }
  return true;
}

export class Game3D {
  constructor({ viewportEl, saveManager, sound, callbacks }) {
    this.viewportEl = viewportEl;
    this.save = saveManager;
    this.sound = sound;
    this.callbacks = callbacks || {};

    this.quality = this.save.data.quality || "medium";
    this.camModeIdx = 0;
    this.cameraModes = [
      { name: "Arcade", offsetY: 17.2, offsetZ: 16.5, lookAheadZ: -1.5, fov: 46 },
      { name: "Cercana", offsetY: 10.5, offsetZ: 11.2, lookAheadZ: -2.2, fov: 54 },
    ];

    this.input = {
      joyX: 0,
      joyZ: 0,
      keyUp: false,
      keyDown: false,
      keyLeft: false,
      keyRight: false,
    };

    this.state = {
      mode: "start", // "start" | "playing" | "paused" | "stageclear" | "gameover"
      playType: "tour", // "tour" | "endless"
      venueIdx: 0,
      score: 0,
      famaEarned: 0,
      caught: 0,
      hearts: 5,
      maxHearts: 5,
      combo: 1,
      bestCombo: 1,
      comboTimer: 0,
      level: 1,
      timeLeft: 65,
      elapsed: 0,
      hype: 0,
      soloTimer: 0,
      turboTimer: 0,
      magnetTimer: 0,
      pickupSpawnTimer: 5.5,
      shakeTimer: 0,
      shakeAmp: 0,
      damageFlash: 0,
      bossDefeatedCount: 0,
      nextEndlessBossAt: 12,
      player: {
        x: 0,
        z: 3.5,
        vx: 0,
        vz: 0,
        radius: 0.9,
        yaw: Math.PI,
        walkPhase: 0,
        riffCd: 0,
        dashCd: 0,
        dashTimer: 0,
        dashDirX: 0,
        dashDirZ: -1,
        invulnTimer: 0,
        strumTimer: 0,
        mesh: null,
      },
      girls: [],
      bouncers: [],
      paparazzi: [],
      boss: null,
      bossRings: [],
      waves: [],
      notes: [],
      pickups: [],
      particles: [],
      popups: [],
    };

    this.initThree();
    this.loadVenue(0);
    this.rebuildPlayerMesh();
    this.resetMatch(false);
    this.state.mode = "start";

    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.quality !== "low",
      powerPreference: "high-performance",
    });
    this.applyRendererQuality();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.viewportEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 160);
    this.camera.position.set(0, 17.5, 16.5);

    this.hemiLight = new THREE.HemisphereLight(0x9b8cff, 0x1a0b2e, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4e8, 1.15);
    this.dirLight.position.set(14, 28, 18);
    this.dirLight.castShadow = this.quality === "high";
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 75;
    this.dirLight.shadow.camera.left = -28;
    this.dirLight.shadow.camera.right = 28;
    this.dirLight.shadow.camera.top = 24;
    this.dirLight.shadow.camera.bottom = -24;
    this.scene.add(this.dirLight);

    this.playerLight = new THREE.PointLight(0xff2e93, 7, 13, 1.6);
    this.playerLight.position.set(0, 2.2, 0);
    this.scene.add(this.playerLight);

    this.iconTextures = createIconTextures();
    this.venueEnv = null;

    // Raycast helpers
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.hitPoint = new THREE.Vector3();

    this.renderer.domElement.addEventListener("pointerdown", (e) => {
      if (this.state.mode !== "playing") return;
      this.pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint)) {
        this.triggerRiff(this.hitPoint.x, this.hitPoint.z);
      } else {
        this.triggerRiff();
      }
    });

    window.addEventListener("resize", () => this.onResize());
  }

  applyRendererQuality() {
    const cap = this.quality === "high" ? 2 : this.quality === "medium" ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.shadowMap.enabled = this.quality === "high";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.dirLight) {
      this.dirLight.castShadow = this.quality === "high";
    }
  }

  setQuality(q) {
    this.quality = q;
    this.save.data.quality = q;
    this.save.save();
    this.applyRendererQuality();
    this.loadVenue(this.state.venueIdx);
    this.rebuildPlayerMesh();
  }

  cycleQuality() {
    const order = ["high", "medium", "low"];
    const next = order[(order.indexOf(this.quality) + 1) % order.length];
    this.setQuality(next);
    return next;
  }

  cycleCamera() {
    this.camModeIdx = (this.camModeIdx + 1) % this.cameraModes.length;
    return this.cameraModes[this.camModeIdx].name;
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.applyRendererQuality();
  }

  loadVenue(venueIdx) {
    this.state.venueIdx = clamp(venueIdx, 0, VENUES.length - 1);
    const venue = VENUES[this.state.venueIdx];
    this.sound.setBpm(venue.bpm);
    if (this.venueEnv) this.venueEnv.dispose();
    this.venueEnv = buildVenueEnvironment(this.scene, venue, this.quality);
  }

  rebuildPlayerMesh() {
    const p = this.state.player;
    if (p.mesh) this.scene.remove(p.mesh.root);
    p.mesh = createPlayerMesh(this.save.getGuitarConfig(), this.quality !== "high");
    p.mesh.root.position.set(p.x, 0, p.z);
    p.mesh.root.rotation.y = p.yaw;
    this.scene.add(p.mesh.root);
  }

  clearDynamicEntities() {
    const s = this.state;
    for (const g of s.girls) this.scene.remove(g.mesh.root);
    for (const b of s.bouncers) this.scene.remove(b.mesh.root);
    for (const pap of s.paparazzi) this.scene.remove(pap.mesh.root);
    if (s.boss) this.scene.remove(s.boss.mesh.root);
    for (const r of s.bossRings) {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
    }
    for (const w of s.waves) {
      this.scene.remove(w.mesh);
      w.mesh.geometry.dispose();
      w.mesh.material.dispose();
    }
    for (const n of s.notes) {
      this.scene.remove(n.sprite);
      n.sprite.material.dispose();
    }
    for (const pk of s.pickups) this.scene.remove(pk.mesh.root);
    for (const pt of s.particles) {
      this.scene.remove(pt.obj);
      if (pt.ownGeo) pt.obj.geometry.dispose();
      pt.obj.material.dispose();
    }
    for (const pop of s.popups) {
      this.scene.remove(pop.sprite);
      pop.sprite.material.map.dispose();
      pop.sprite.material.dispose();
    }

    s.girls = [];
    s.bouncers = [];
    s.paparazzi = [];
    s.boss = null;
    s.bossRings = [];
    s.waves = [];
    s.notes = [];
    s.pickups = [];
    s.particles = [];
    s.popups = [];
  }

  resetMatch(announce = true) {
    this.clearDynamicEntities();
    const s = this.state;
    const venue = VENUES[s.venueIdx];
    const staminaLvl = this.save.data.upgrades.stamina || 0;

    s.score = 0;
    s.famaEarned = 0;
    s.caught = 0;
    s.hearts = s.maxHearts;
    s.combo = 1;
    s.bestCombo = 1;
    s.comboTimer = 0;
    s.level = 1;
    s.timeLeft = venue.startTime + staminaLvl * 6;
    s.elapsed = 0;
    s.hype = 0;
    s.soloTimer = 0;
    s.turboTimer = 0;
    s.magnetTimer = 0;
    s.pickupSpawnTimer = 5.5;
    s.shakeTimer = 0;
    s.damageFlash = 0;
    s.bossDefeatedCount = 0;
    s.nextEndlessBossAt = 12;

    const p = s.player;
    p.x = 0;
    p.z = 3.5;
    p.vx = 0;
    p.vz = 0;
    p.yaw = Math.PI;
    p.walkPhase = 0;
    p.riffCd = 0;
    p.dashCd = 0;
    p.dashTimer = 0;
    p.invulnTimer = 0;
    p.strumTimer = 0;
    p.mesh.root.position.set(p.x, 0, p.z);
    p.mesh.root.rotation.y = p.yaw;

    for (let i = 0; i < 5; i++) {
      this.spawnGirl(i === 0 ? "pop" : i === 1 ? "indie" : null);
    }

    if (announce && this.callbacks.onBanner) {
      this.callbacks.onBanner(`🎸 ${venue.name.toUpperCase()} · ¡A SEDUCIR!`);
    }
    this.emitHud();
  }

  startMatch(playType, venueIdx) {
    this.sound.init();
    this.state.playType = playType || this.state.playType;
    if (typeof venueIdx === "number" && venueIdx !== this.state.venueIdx) {
      this.loadVenue(venueIdx);
    }
    this.rebuildPlayerMesh();
    this.resetMatch(true);
    this.state.mode = "playing";
  }

  pause() {
    if (this.state.mode === "playing") {
      this.state.mode = "paused";
    }
  }

  resume() {
    if (this.state.mode === "paused") {
      this.state.mode = "playing";
    }
  }

  findClearSpawn(margin, minDistFromPlayer) {
    const p = this.state.player;
    for (let i = 0; i < 40; i++) {
      const x = randRange(-ARENA_HALF_X + margin + 1.0, ARENA_HALF_X - margin - 1.0);
      const z = randRange(-ARENA_HALF_Z + margin + 1.0, ARENA_HALF_Z - margin - 1.0);
      if (!isPointClearOfAmps(x, z, margin + 0.8)) continue;
      if (distXZ(x, z, p.x, p.z) < minDistFromPlayer) continue;
      return { x, z };
    }
    return { x: -16, z: -11 };
  }

  spawnGirl(forceType = null) {
    let typeKey = forceType;
    if (!typeKey) {
      const r = Math.random();
      if (r < 0.36) typeKey = "pop";
      else if (r < 0.62) typeKey = "indie";
      else if (r < 0.82) typeKey = "diva";
      else if (r < 0.93) typeKey = "shy";
      else typeKey = "vip";
    }
    const cfg = GIRL_TYPES[typeKey];
    const pos = this.findClearSpawn(cfg.radius, 8.0);
    const hairColor = HAIR_PALETTES[Math.floor(Math.random() * HAIR_PALETTES.length)];
    const hairStyle = HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)];
    const mesh = createGirlMesh(typeKey, hairColor, hairStyle, this.quality !== "high", this.iconTextures);
    mesh.root.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh.root);

    const angle = Math.random() * Math.PI * 2;
    this.state.girls.push({
      type: typeKey,
      x: pos.x,
      z: pos.z,
      vx: Math.cos(angle) * 2.5,
      vz: Math.sin(angle) * 2.5,
      yaw: angle,
      radius: cfg.radius,
      wanderAngle: angle,
      wanderTimer: randRange(0.9, 2.2),
      charmedTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strutDir: Math.random() < 0.5 ? 1 : -1,
      mesh,
    });
  }

  spawnBouncer() {
    const pos = this.findClearSpawn(1.0, 12.0);
    const mesh = createBouncerMesh(this.quality !== "high", this.iconTextures);
    mesh.root.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh.root);

    this.state.bouncers.push({
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      radius: 0.95,
      stunTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      mesh,
    });
  }

  spawnPaparazzi() {
    const pos = this.findClearSpawn(1.0, 11.5);
    const mesh = createPaparazziMesh(this.quality !== "high", this.iconTextures);
    mesh.root.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh.root);

    this.state.paparazzi.push({
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      radius: 0.88,
      stunTimer: 0,
      chargeTimer: 0,
      flashCooldown: randRange(2.2, 3.6),
      walkPhase: 0,
      mesh,
    });
  }

  spawnBoss() {
    if (this.state.boss) return;
    const s = this.state;
    const venue = VENUES[s.venueIdx];
    const hpBonus = s.playType === "endless" ? s.bossDefeatedCount * 3 : 0;
    const maxHp = venue.bossHp + hpBonus;
    const mesh = createBossMesh(s.venueIdx, this.quality !== "high");
    mesh.root.position.set(0, 0, -10.5);
    this.scene.add(mesh.root);

    s.boss = {
      name: venue.bossName,
      x: 0,
      z: -10.5,
      radius: 1.55,
      hp: maxHp,
      maxHp,
      orbitAngle: 0,
      attackTimer: 2.2,
      hitFlash: 0,
      mesh,
    };

    this.sound.playBossSpawn();
    if (this.callbacks.onBanner) {
      this.callbacks.onBanner(`🚨 ¡APARECE ${venue.bossName}! ¡DERRÓTALO CON RIFFS!`);
    }
  }

  spawnPickup() {
    if (this.state.pickups.length >= 2) return;
    const kinds = this.state.hearts < this.state.maxHearts
      ? ["turbo", "magnet", "time", "heart", "fama"]
      : ["turbo", "magnet", "time", "fama"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const pos = this.findClearSpawn(1.0, 5.5);
    const mesh = createPickupMesh(kind);
    mesh.root.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh.root);

    this.state.pickups.push({
      kind,
      x: pos.x,
      z: pos.z,
      radius: 0.9,
      life: 14.0,
      pulse: 0,
      mesh,
    });
  }

  addParticles(x, y, z, colors, count, speed = 6.5, texKey = null) {
    const cap = this.quality === "low" ? Math.ceil(count * 0.5) : count;
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = randRange(speed * 0.35, speed);
      const col = colors[Math.floor(Math.random() * colors.length)];
      let obj;
      let ownGeo = false;

      if (texKey && this.iconTextures[texKey]) {
        const mat = new THREE.SpriteMaterial({
          map: this.iconTextures[texKey],
          color: col,
          transparent: true,
          depthWrite: false,
        });
        obj = new THREE.Sprite(mat);
        obj.scale.setScalar(randRange(0.45, 0.78));
      } else {
        const geo = new THREE.SphereGeometry(randRange(0.11, 0.2), 6, 6);
        const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true });
        obj = new THREE.Mesh(geo, mat);
        ownGeo = true;
      }

      obj.position.set(x, y, z);
      this.scene.add(obj);
      this.state.particles.push({
        obj,
        ownGeo,
        vx: Math.cos(a) * sp,
        vy: randRange(2.5, 6.2),
        vz: Math.sin(a) * sp,
        life: randRange(0.45, 0.9),
        maxLife: 0.9,
      });
    }
  }

  addPopup(x, y, z, text, color = "#ffd13b", fontSize = 36) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const g = c.getContext("2d");
    g.font = `900 ${fontSize}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 8;
    g.strokeStyle = "rgba(8, 3, 18, 0.92)";
    g.strokeText(text, 256, 64);
    g.fillStyle = color;
    g.fillText(text, 256, 64);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(4.8, 1.2, 1);
    this.scene.add(sprite);

    this.state.popups.push({
      sprite,
      vy: 2.1,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  findAutoAimTarget() {
    const p = this.state.player;
    let bestTarget = null;
    let bestDist = 11.5;

    if (this.state.boss) {
      const d = distXZ(p.x, p.z, this.state.boss.x, this.state.boss.z);
      if (d < 13.5) return this.state.boss;
    }

    for (const g of this.state.girls) {
      if (g.charmedTimer > 0) continue;
      const d = distXZ(p.x, p.z, g.x, g.z);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = g;
      }
    }
    return bestTarget;
  }

  triggerRiff(targetX = null, targetZ = null, useAutoAim = false) {
    if (this.state.mode !== "playing") return;
    const s = this.state;
    const p = s.player;
    if (p.riffCd > 0) return;

    const guitar = this.save.getGuitarConfig();
    const ampLvl = this.save.data.upgrades.amp || 0;
    const accuracy = this.sound.getBeatAccuracy();

    if (targetX !== null && targetZ !== null) {
      p.yaw = Math.atan2(targetX - p.x, targetZ - p.z);
    } else if (useAutoAim) {
      const autoTarget = this.findAutoAimTarget();
      if (autoTarget) {
        p.yaw = Math.atan2(autoTarget.x - p.x, autoTarget.z - p.z);
      }
    }

    const isBoosted = s.soloTimer > 0 || s.turboTimer > 0;
    p.riffCd = (isBoosted ? 0.25 : 0.42) * guitar.cdMult;
    p.strumTimer = 0.26;
    this.sound.playRiffWave(accuracy);

    if (this.callbacks.onBeatJudge) {
      this.callbacks.onBeatJudge(accuracy);
    }

    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const beatMult = accuracy === "perfect" ? 1.42 : accuracy === "good" ? 1.18 : 1.0;
    const maxRadius =
      (isBoosted ? 8.6 : 6.4) * guitar.rangeMult * (1 + ampLvl * 0.1) * beatMult;
    const waveColor =
      accuracy === "perfect" ? 0xffd13b : s.soloTimer > 0 ? 0xffd13b : 0x00f0ff;

    if (accuracy === "perfect") {
      this.addPopup(p.x, 3.0, p.z, "⚡ ¡PERFECTO!", "#ffd13b", 32);
    }

    const ringGeo = new THREE.RingGeometry(0.55, 0.95, 28, 1, -1.05, 2.1);
    const ringMat = new THREE.MeshBasicMaterial({
      color: waveColor,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(ringGeo, ringMat);
    waveMesh.rotation.x = -Math.PI / 2;
    waveMesh.rotation.z = p.yaw - Math.PI / 2;
    waveMesh.position.set(p.x + fwdX * 0.8, 0.35, p.z + fwdZ * 0.8);
    this.scene.add(waveMesh);

    s.waves.push({
      x: p.x + fwdX * 0.8,
      z: p.z + fwdZ * 0.8,
      yaw: p.yaw,
      radius: 0.9,
      maxRadius,
      life: 0.34,
      maxLife: 0.34,
      accuracy,
      hitIds: new Set(),
      mesh: waveMesh,
    });

    const noteCount = accuracy === "perfect" || isBoosted ? 5 : 3;
    const spread = 0.62;
    for (let i = 0; i < noteCount; i++) {
      const offset = noteCount === 1 ? 0 : (i / (noteCount - 1) - 0.5) * spread;
      const a = p.yaw + offset;
      const tex = accuracy === "perfect"
        ? this.iconTextures.star
        : i % 2 === 0
          ? this.iconTextures.note2
          : this.iconTextures.note1;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.95, 0.95, 1);
      sprite.position.set(p.x + Math.sin(a) * 1.1, 1.1, p.z + Math.cos(a) * 1.1);
      this.scene.add(sprite);

      s.notes.push({
        x: sprite.position.x,
        z: sprite.position.z,
        vx: Math.sin(a) * 20.0,
        vz: Math.cos(a) * 20.0,
        life: isBoosted ? 0.85 : 0.68,
        accuracy,
        sprite,
      });
    }
  }

  triggerDash() {
    if (this.state.mode !== "playing") return;
    const p = this.state.player;
    if (p.dashCd > 0 || p.dashTimer > 0) return;

    const staminaLvl = this.save.data.upgrades.stamina || 0;
    const dir = this.getMoveVector();
    let dx = dir.x;
    let dz = dir.z;
    if (dx === 0 && dz === 0) {
      dx = Math.sin(p.yaw);
      dz = Math.cos(p.yaw);
    }

    p.dashDirX = dx;
    p.dashDirZ = dz;
    p.yaw = Math.atan2(dx, dz);
    p.dashTimer = 0.22;
    p.dashCd = Math.max(0.75, 1.32 - staminaLvl * 0.09);
    this.sound.playDash();
    this.addParticles(p.x, 0.8, p.z, [0x00f0ff, 0xff2e93, 0xffd13b], 12, 7.5);
  }

  activateSolo() {
    if (this.state.mode !== "playing") return;
    const s = this.state;
    if (s.hype < 100 || s.soloTimer > 0) return;

    s.hype = 0;
    s.soloTimer = 8.0;
    this.sound.playSoloStart();
    if (this.callbacks.onBanner) {
      this.callbacks.onBanner("🔥 ¡MODO SOLO x2! ¡ONDA EXPANSIVA TOTAL!");
    }

    // 360° Mega Riff Shockwave charms all nearby girls & damages boss!
    const p = s.player;
    const ringGeo = new THREE.RingGeometry(0.6, 1.15, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd13b,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const megaWave = new THREE.Mesh(ringGeo, ringMat);
    megaWave.rotation.x = -Math.PI / 2;
    megaWave.position.set(p.x, 0.38, p.z);
    this.scene.add(megaWave);

    s.waves.push({
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      radius: 1.0,
      maxRadius: 15.0,
      life: 0.5,
      maxLife: 0.5,
      accuracy: "perfect",
      is360: true,
      hitIds: new Set(),
      mesh: megaWave,
    });

    this.addParticles(p.x, 1.6, p.z, [0xffd13b, 0xff2e93, 0x00f0ff], 22, 9.5, "star");
  }

  charmGirlByRiff(girl, accuracy = "normal") {
    const p = this.state.player;
    const magLvl = this.save.data.upgrades.magnet || 0;
    const wasCharmed = girl.charmedTimer > 0;
    girl.charmedTimer = (2.5 + magLvl * 0.5) * (accuracy === "perfect" ? 1.35 : 1);

    if (!wasCharmed) {
      const label = girl.type === "shy" && accuracy === "perfect" ? "💖 ¡FLECHADA x2!" : "💕 ¡FLECHADA!";
      this.addPopup(girl.x, 2.7, girl.z, label, "#ff77bb", 32);
      this.addParticles(girl.x, 1.4, girl.z, [0xff2e93, 0xffd13b], 6, 4.8, "heart");
    }

    const dx = p.x - girl.x;
    const dz = p.z - girl.z;
    const d = Math.hypot(dx, dz) || 1;
    girl.vx = (dx / d) * 4.4;
    girl.vz = (dz / d) * 4.4;
  }

  catchGirl(index) {
    const s = this.state;
    const girl = s.girls[index];
    const cfg = GIRL_TYPES[girl.type];
    const guitar = this.save.getGuitarConfig();

    if (s.comboTimer > 0) s.combo = Math.min(15, s.combo + 1);
    else s.combo = 1;
    s.comboTimer = 3.8;
    if (s.combo > s.bestCombo) s.bestCombo = s.combo;

    const soloMult = s.soloTimer > 0 ? 2 : 1;
    const earned = Math.round(cfg.points * s.combo * soloMult * guitar.scoreMult);
    s.score += earned;
    s.caught += 1;
    s.famaEarned += cfg.fama;
    s.timeLeft = Math.min(99, s.timeLeft + cfg.timeBonus);

    if (s.soloTimer <= 0) {
      s.hype = Math.min(100, s.hype + cfg.hype * guitar.hypeMult);
    }

    this.sound.playCatch(s.combo);
    s.shakeTimer = 0.14;
    s.shakeAmp = Math.min(0.4, 0.12 + s.combo * 0.02);

    this.addParticles(girl.x, 1.3, girl.z, [0xff2e93, 0xff77bb, 0xffd13b], 12, 6.8, "heart");
    this.addPopup(girl.x, 2.6, girl.z, `+${earned} · +${cfg.fama}★`, girl.type === "vip" ? "#ffd13b" : "#ff6ec7", 38);

    this.scene.remove(girl.mesh.root);
    s.girls.splice(index, 1);

    // Check Boss / Goal triggers
    const venue = VENUES[s.venueIdx];
    if (s.playType === "tour") {
      if (!s.boss && s.caught >= venue.goalFans) {
        this.spawnBoss();
      }
    } else {
      if (!s.boss && s.caught >= s.nextEndlessBossAt) {
        s.nextEndlessBossAt += 14;
        this.spawnBoss();
      }
    }

    const newLevel = 1 + Math.floor(s.caught / 6);
    if (newLevel > s.level) {
      s.level = newLevel;
      this.sound.playLevelUp();
      this.spawnGirl("vip");
    }
  }

  damageBoss(amount) {
    const boss = this.state.boss;
    if (!boss) return;
    boss.hp -= amount;
    boss.hitFlash = 0.18;
    this.sound.playBossHit();
    this.addPopup(boss.x, 3.6, boss.z, `-${amount} 🎸`, "#ffd13b", 40);
    this.addParticles(boss.x, 1.8, boss.z, [0xffd13b, 0xff2e93], 10, 7.5, "star");

    if (boss.hp <= 0) {
      this.defeatBoss();
    }
  }

  defeatBoss() {
    const s = this.state;
    const boss = s.boss;
    if (!boss) return;

    this.sound.playBossDefeat();
    this.addParticles(boss.x, 2.0, boss.z, [0xffd13b, 0xff2e93, 0x00f0ff], 26, 11, "star");
    this.scene.remove(boss.mesh.root);
    s.boss = null;
    s.bossDefeatedCount += 1;

    const venue = VENUES[s.venueIdx];
    s.score += 1500;
    s.famaEarned += venue.clearFama;

    if (s.playType === "tour") {
      this.finishStageClear();
    } else {
      s.timeLeft = Math.min(99, s.timeLeft + 15);
      if (this.callbacks.onBanner) {
        this.callbacks.onBanner(`🏆 ¡JEFE DERROTADO! +1500 PTS · +${venue.clearFama}★`);
      }
    }
  }

  damagePlayer(label) {
    const s = this.state;
    const p = s.player;
    if (p.invulnTimer > 0 || p.dashTimer > 0 || s.soloTimer > 0) return;

    p.invulnTimer = 1.5;
    s.hearts = Math.max(0, s.hearts - 1);
    s.combo = 1;
    s.comboTimer = 0;
    s.timeLeft = Math.max(0, s.timeLeft - 3);
    s.shakeTimer = 0.25;
    s.shakeAmp = 0.45;
    s.damageFlash = 1.0;
    this.sound.playBump();
    this.addPopup(p.x, 2.9, p.z, label, "#ff4757", 36);
    this.addParticles(p.x, 1.2, p.z, [0xff4757, 0xffd13b], 12, 6.5);

    if (s.hearts <= 0) {
      this.finishGameOver();
    }
  }

  finishStageClear() {
    const s = this.state;
    s.mode = "stageclear";
    this.sound.playStageClear();

    this.save.data.fama += s.famaEarned;
    let isNewRecord = false;
    if (s.score > this.save.data.bestScore) {
      this.save.data.bestScore = s.score;
      isNewRecord = true;
    }

    // Unlock next tour venue
    const nextIdx = s.venueIdx + 1;
    if (nextIdx < VENUES.length) {
      this.save.unlockVenue(VENUES[nextIdx].id);
    }
    this.save.save();

    if (this.callbacks.onStageClear) {
      this.callbacks.onStageClear({
        venue: VENUES[s.venueIdx],
        hasNextVenue: nextIdx < VENUES.length,
        score: s.score,
        famaEarned: s.famaEarned,
        caught: s.caught,
        bestCombo: s.bestCombo,
        isNewRecord,
      });
    }
  }

  finishGameOver() {
    const s = this.state;
    s.mode = "gameover";
    this.sound.playGameOver();

    this.save.data.fama += s.famaEarned;
    let isNewRecord = false;
    if (s.score > this.save.data.bestScore) {
      this.save.data.bestScore = s.score;
      isNewRecord = true;
    }
    this.save.save();

    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({
        score: s.score,
        famaEarned: s.famaEarned,
        caught: s.caught,
        bestCombo: s.bestCombo,
        bestScore: this.save.data.bestScore,
        isNewRecord,
      });
    }
  }

  getMoveVector() {
    let x = (this.input.keyRight ? 1 : 0) - (this.input.keyLeft ? 1 : 0) + this.input.joyX;
    let z = (this.input.keyDown ? 1 : 0) - (this.input.keyUp ? 1 : 0) + this.input.joyZ;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z, mag: Math.min(1, len) };
  }

  update(dt) {
    const s = this.state;
    s.elapsed += dt;
    this.updateStageVisuals();

    if (s.mode !== "playing") {
      this.updateCamera(dt);
      return;
    }

    s.timeLeft -= dt;
    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      this.emitHud();
      this.finishGameOver();
      return;
    }

    const isSolo = s.soloTimer > 0;
    this.sound.updateBeat(dt, isSolo, s.level);

    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.combo = 1;
    }
    if (s.soloTimer > 0) s.soloTimer = Math.max(0, s.soloTimer - dt);
    if (s.turboTimer > 0) s.turboTimer = Math.max(0, s.turboTimer - dt);
    if (s.magnetTimer > 0) s.magnetTimer = Math.max(0, s.magnetTimer - dt);
    if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
    if (s.damageFlash > 0) s.damageFlash = Math.max(0, s.damageFlash - dt * 2.4);

    // Player movement
    const p = s.player;
    if (p.riffCd > 0) p.riffCd = Math.max(0, p.riffCd - dt);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.strumTimer > 0) p.strumTimer = Math.max(0, p.strumTimer - dt);

    const speedLvl = this.save.data.upgrades.speed || 0;
    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDirX * 26.5;
      p.vz = p.dashDirZ * 26.5;
      p.mesh.bodyPivot.rotation.x = 0.35;
    } else {
      p.mesh.bodyPivot.rotation.x *= 0.82;
      const move = this.getMoveVector();
      let speed = 12.6 * (1 + speedLvl * 0.08);
      if (s.turboTimer > 0) speed *= 1.32;
      if (isSolo) speed *= 1.22;

      if (move.mag > 0.05) {
        p.vx = move.x * speed;
        p.vz = move.z * speed;
        p.yaw = lerpAngle(p.yaw, Math.atan2(move.x, move.z), Math.min(1, dt * 16));
        p.walkPhase += dt * (11 + move.mag * 5);
      } else {
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    resolveObstacleCollision(p, p.radius);

    // Sync player 3D mesh
    const pm = p.mesh;
    pm.root.position.set(p.x, 0, p.z);
    pm.root.rotation.y = p.yaw;
    const spd = Math.hypot(p.vx, p.vz);
    const swing = spd > 0.6 ? Math.sin(p.walkPhase) * 0.55 : 0;
    pm.legL.rotation.x = swing;
    pm.legR.rotation.x = -swing;
    pm.bodyPivot.position.y = spd > 0.6 ? Math.abs(Math.sin(p.walkPhase)) * 0.09 : 0;

    if (p.strumTimer > 0) {
      pm.guitarGroup.rotation.z = -0.32 + Math.sin(p.strumTimer * 48) * 0.28;
      this.playerLight.intensity = 15;
      this.playerLight.color.setHex(isSolo ? 0xffd13b : 0x00f0ff);
    } else {
      pm.guitarGroup.rotation.z = -0.32;
      this.playerLight.intensity = isSolo ? 13 : 6.5;
      this.playerLight.color.setHex(isSolo ? 0xffd13b : 0xff2e93);
    }
    this.playerLight.position.set(p.x, 2.4, p.z);

    pm.auraMat.opacity = isSolo ? 0.55 + Math.sin(s.elapsed * 12) * 0.2 : 0;
    pm.auraRing.scale.setScalar(1 + Math.sin(s.elapsed * 8) * 0.08);
    pm.magMat.opacity = s.magnetTimer > 0 ? 0.5 : 0;
    pm.magRing.rotation.z += dt * 3;
    pm.bodyPivot.visible = !(p.invulnTimer > 0 && Math.floor(s.elapsed * 18) % 2 === 0);

    // Maintain girls & enemies
    const desiredGirls = Math.min(8, 4 + s.level);
    while (s.girls.length < desiredGirls) this.spawnGirl();

    const desiredBouncers = s.level >= 2 ? Math.min(3, s.level - 1) : s.elapsed > 14 ? 1 : 0;
    while (s.bouncers.length < desiredBouncers) this.spawnBouncer();

    const desiredPaparazzi = s.venueIdx >= 1 || s.level >= 3 ? Math.min(2, Math.max(1, s.venueIdx)) : 0;
    while (s.paparazzi.length < desiredPaparazzi) this.spawnPaparazzi();

    // Pickups
    s.pickupSpawnTimer -= dt;
    if (s.pickupSpawnTimer <= 0) {
      this.spawnPickup();
      s.pickupSpawnTimer = randRange(8.5, 12.0);
    }

    const magLvl = this.save.data.upgrades.magnet || 0;
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const pk = s.pickups[i];
      pk.pulse += dt * 4;
      pk.life -= dt;
      pk.mesh.iconMesh.rotation.y += dt * 2.4;
      pk.mesh.iconMesh.position.y = 1.05 + Math.sin(pk.pulse) * 0.22;

      if (pk.life <= 0) {
        this.scene.remove(pk.mesh.root);
        s.pickups.splice(i, 1);
        continue;
      }

      if (distXZ(p.x, p.z, pk.x, pk.z) < p.radius + pk.radius) {
        this.sound.playPowerup();
        if (pk.kind === "turbo") {
          s.turboTimer = 6.0 + magLvl * 1.2;
          this.addPopup(pk.x, 2.6, pk.z, "⚡ ¡AMP TURBO!", "#00f0ff", 34);
        } else if (pk.kind === "magnet") {
          s.magnetTimer = 5.5 + magLvl * 1.3;
          this.addPopup(pk.x, 2.6, pk.z, "🎸 ¡PÚA DORADA!", "#ffd13b", 34);
        } else if (pk.kind === "heart") {
          s.hearts = Math.min(s.maxHearts, s.hearts + 1);
          this.addPopup(pk.x, 2.6, pk.z, "💖 +1 CORAZÓN", "#ff4da6", 34);
        } else if (pk.kind === "fama") {
          s.famaEarned += 20;
          this.addPopup(pk.x, 2.6, pk.z, "★ +20 FAMA", "#ffd13b", 34);
        } else {
          s.timeLeft = Math.min(99, s.timeLeft + 8);
          this.addPopup(pk.x, 2.6, pk.z, "⏱️ +8s EXTRA", "#2ee59d", 34);
        }
        this.scene.remove(pk.mesh.root);
        s.pickups.splice(i, 1);
      }
    }

    // Update Riff Waves
    for (let i = s.waves.length - 1; i >= 0; i--) {
      const w = s.waves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mesh.material.dispose();
        s.waves.splice(i, 1);
        continue;
      }
      const prog = 1 - w.life / w.maxLife;
      w.radius = 0.9 + (w.maxRadius - 0.9) * prog;
      const scaleFactor = w.radius / 0.9;
      w.mesh.scale.set(scaleFactor, scaleFactor, 1);
      w.mesh.material.opacity = (w.life / w.maxLife) * 0.9;

      for (const g of s.girls) {
        if (w.hitIds.has(g)) continue;
        const d = distXZ(w.x, w.z, g.x, g.z);
        if (d <= w.radius + g.radius) {
          if (w.is360 || d < 2.2) {
            w.hitIds.add(g);
            this.charmGirlByRiff(g, w.accuracy);
          } else {
            let diff = Math.atan2(g.x - w.x, g.z - w.z) - w.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= 1.1) {
              w.hitIds.add(g);
              this.charmGirlByRiff(g, w.accuracy);
            }
          }
        }
      }

      for (const b of s.bouncers) {
        if (w.hitIds.has(b)) continue;
        if (distXZ(w.x, w.z, b.x, b.z) <= w.radius + b.radius) {
          w.hitIds.add(b);
          b.stunTimer = 0.9;
          const kAng = Math.atan2(b.x - p.x, b.z - p.z);
          b.vx = Math.sin(kAng) * 11.5;
          b.vz = Math.cos(kAng) * 11.5;
          this.addPopup(b.x, 2.7, b.z, "💫 ¡ATURDIDO!", "#00f0ff", 28);
        }
      }

      for (const pap of s.paparazzi) {
        if (w.hitIds.has(pap)) continue;
        if (distXZ(w.x, w.z, pap.x, pap.z) <= w.radius + pap.radius) {
          w.hitIds.add(pap);
          pap.stunTimer = 1.2;
          pap.chargeTimer = 0;
          pap.mesh.coneMat.opacity = 0;
          this.addPopup(pap.x, 2.6, pap.z, "📸 ¡BLOQUEADO!", "#00f0ff", 28);
        }
      }

      if (s.boss && !w.hitIds.has(s.boss)) {
        if (distXZ(w.x, w.z, s.boss.x, s.boss.z) <= w.radius + s.boss.radius) {
          w.hitIds.add(s.boss);
          this.damageBoss(w.accuracy === "perfect" ? 2 : 1);
        }
      }
    }

    // Update Note Projectiles
    for (let i = s.notes.length - 1; i >= 0; i--) {
      const n = s.notes[i];
      n.x += n.vx * dt;
      n.z += n.vz * dt;
      n.life -= dt;
      n.sprite.position.set(n.x, 1.1 + Math.sin(s.elapsed * 14 + i) * 0.2, n.z);

      let remove =
        n.life <= 0 ||
        Math.abs(n.x) > ARENA_HALF_X ||
        Math.abs(n.z) > ARENA_HALF_Z ||
        !isPointClearOfAmps(n.x, n.z, 0.2);

      if (!remove) {
        for (const g of s.girls) {
          if (distXZ(n.x, n.z, g.x, g.z) < g.radius + 0.6) {
            this.charmGirlByRiff(g, n.accuracy);
            remove = true;
            break;
          }
        }
      }
      if (!remove && s.boss && distXZ(n.x, n.z, s.boss.x, s.boss.z) < s.boss.radius + 0.5) {
        this.damageBoss(1);
        remove = true;
      }
      if (!remove) {
        for (const b of s.bouncers) {
          if (distXZ(n.x, n.z, b.x, b.z) < b.radius + 0.5) {
            b.stunTimer = Math.max(b.stunTimer, 0.6);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.scene.remove(n.sprite);
        n.sprite.material.dispose();
        s.notes.splice(i, 1);
      }
    }

    // Update Girls
    for (let i = s.girls.length - 1; i >= 0; i--) {
      const g = s.girls[i];
      const cfg = GIRL_TYPES[g.type];
      if (g.charmedTimer > 0) g.charmedTimer = Math.max(0, g.charmedTimer - dt);

      const dxP = p.x - g.x;
      const dzP = p.z - g.z;
      const dP = Math.hypot(dxP, dzP) || 1;
      const magnetized = (s.magnetTimer > 0 || isSolo) && dP < 13.5;

      let steerX = 0;
      let steerZ = 0;
      let targetSpeed = cfg.speed + (s.level - 1) * 0.35;

      if (g.charmedTimer > 0 || magnetized) {
        steerX = dxP / dP;
        steerZ = dzP / dP;
        targetSpeed = magnetized ? 7.2 : 4.8;
      } else if (dP < 11.2) {
        const awayX = -dxP / dP;
        const awayZ = -dzP / dP;
        let sideWeight = 0;
        if (g.type === "diva") sideWeight = 0.55 * g.strutDir;
        else if (g.type === "vip") sideWeight = 0.7 * Math.sin(s.elapsed * 3.5 + i);

        steerX = awayX - awayZ * sideWeight;
        steerZ = awayZ + awayX * sideWeight;

        const margin = 3.8;
        if (g.x < -ARENA_HALF_X + margin) steerX += ((-ARENA_HALF_X + margin - g.x) / margin) * 2.0;
        if (g.x > ARENA_HALF_X - margin) steerX -= ((g.x - (ARENA_HALF_X - margin)) / margin) * 2.0;
        if (g.z < -ARENA_HALF_Z + margin) steerZ += ((-ARENA_HALF_Z + margin - g.z) / margin) * 2.0;
        if (g.z > ARENA_HALF_Z - margin) steerZ -= ((g.z - (ARENA_HALF_Z - margin)) / margin) * 2.0;

        for (const amp of AMP_OBSTACLES) {
          const adx = g.x - amp.x;
          const adz = g.z - amp.z;
          const ad = Math.hypot(adx, adz) || 1;
          if (ad < 3.6) {
            steerX += (adx / ad) * 1.4;
            steerZ += (adz / ad) * 1.4;
          }
        }
      } else {
        g.wanderTimer -= dt;
        if (g.wanderTimer <= 0) {
          g.wanderTimer = randRange(1.0, 2.5);
          g.wanderAngle += randRange(-1.4, 1.4);
        }
        steerX = Math.sin(g.wanderAngle);
        steerZ = Math.cos(g.wanderAngle);
        targetSpeed *= 0.45;
      }

      const sLen = Math.hypot(steerX, steerZ) || 1;
      const desiredVx = (steerX / sLen) * targetSpeed;
      const desiredVz = (steerZ / sLen) * targetSpeed;
      const blend = Math.min(1, dt * 7);
      g.vx += (desiredVx - g.vx) * blend;
      g.vz += (desiredVz - g.vz) * blend;

      g.x += g.vx * dt;
      g.z += g.vz * dt;
      resolveObstacleCollision(g, g.radius);

      const gSpd = Math.hypot(g.vx, g.vz);
      if (gSpd > 0.25) g.yaw = lerpAngle(g.yaw, Math.atan2(g.vx, g.vz), Math.min(1, dt * 12));
      g.walkPhase += dt * (4 + gSpd * 1.3);

      const gm = g.mesh;
      gm.root.position.set(g.x, 0, g.z);
      gm.root.rotation.y = g.yaw;
      const gSwing = Math.sin(g.walkPhase) * 0.5;
      gm.legL.rotation.x = gSwing;
      gm.legR.rotation.x = -gSwing;
      gm.bodyPivot.position.y = Math.abs(Math.sin(g.walkPhase)) * 0.08;
      if (gm.crown) gm.crown.rotation.y += dt * 2.2;

      const isCharmed = g.charmedTimer > 0;
      gm.charmMat.opacity = isCharmed ? 0.65 + Math.sin(s.elapsed * 9) * 0.2 : 0;
      gm.heartSprite.visible = isCharmed;
      if (isCharmed) gm.heartSprite.position.y = 2.6 + Math.sin(s.elapsed * 8) * 0.18;

      if (distXZ(p.x, p.z, g.x, g.z) < p.radius + g.radius + 0.22) {
        this.catchGirl(i);
      }
    }

    // Update Bouncers
    for (const b of s.bouncers) {
      if (b.stunTimer > 0) {
        b.stunTimer = Math.max(0, b.stunTimer - dt);
        b.vx *= 0.88;
        b.vz *= 0.88;
      } else {
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        const d = Math.hypot(dx, dz) || 1;
        const bSpeed = 4.9 + (s.level - 1) * 0.32 + s.venueIdx * 0.4;
        b.vx = (dx / d) * bSpeed;
        b.vz = (dz / d) * bSpeed;
        b.yaw = lerpAngle(b.yaw, Math.atan2(dx, dz), Math.min(1, dt * 10));
        b.walkPhase += dt * 8.5;
      }

      b.x += b.vx * dt;
      b.z += b.vz * dt;
      resolveObstacleCollision(b, b.radius);

      const bm = b.mesh;
      bm.root.position.set(b.x, 0, b.z);
      bm.root.rotation.y = b.yaw;
      const bSwing = b.stunTimer > 0 ? 0 : Math.sin(b.walkPhase) * 0.4;
      bm.legL.rotation.x = bSwing;
      bm.legR.rotation.x = -bSwing;
      bm.stunSprite.visible = b.stunTimer > 0;
      if (b.stunTimer > 0) bm.stunSprite.position.x = Math.sin(s.elapsed * 12) * 0.28;

      if (b.stunTimer <= 0 && distXZ(p.x, p.z, b.x, b.z) < p.radius + b.radius - 0.1) {
        const kAng = Math.atan2(p.x - b.x, p.z - b.z);
        p.x += Math.sin(kAng) * 1.4;
        p.z += Math.cos(kAng) * 1.4;
        resolveObstacleCollision(p, p.radius);
        this.damagePlayer("-1 ❤️ ¡SEGURIDAD!");
      }
    }

    // Update Paparazzi (telegraph flash cone!)
    for (const pap of s.paparazzi) {
      const pm2 = pap.mesh;
      if (pap.stunTimer > 0) {
        pap.stunTimer = Math.max(0, pap.stunTimer - dt);
        pm2.stunSprite.visible = true;
        pm2.coneMat.opacity = 0;
      } else {
        pm2.stunSprite.visible = false;
        const dx = p.x - pap.x;
        const dz = p.z - pap.z;
        const d = Math.hypot(dx, dz) || 1;
        pap.yaw = lerpAngle(pap.yaw, Math.atan2(dx, dz), Math.min(1, dt * 7));

        if (pap.chargeTimer > 0) {
          pap.chargeTimer -= dt;
          pm2.coneMat.opacity = 0.28 + Math.sin(s.elapsed * 26) * 0.14;
          if (pap.chargeTimer <= 0) {
            pm2.coneMat.opacity = 0;
            pap.flashCooldown = randRange(3.2, 4.8);
            // Check if player is inside flash cone
            if (d < 5.6) {
              let diff = Math.atan2(dx, dz) - pap.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              if (Math.abs(diff) < 0.52) {
                this.damagePlayer("📸 ¡FLASH! -1 ❤️");
              }
            }
          }
        } else {
          if (d > 5.0) {
            pap.x += (dx / d) * 4.2 * dt;
            pap.z += (dz / d) * 4.2 * dt;
            pap.walkPhase += dt * 7;
          }
          pap.flashCooldown -= dt;
          if (pap.flashCooldown <= 0 && d < 7.5) {
            pap.chargeTimer = 0.95;
          }
        }
        resolveObstacleCollision(pap, pap.radius);
      }

      pm2.root.position.set(pap.x, 0, pap.z);
      pm2.root.rotation.y = pap.yaw;
      const sw = pap.stunTimer > 0 ? 0 : Math.sin(pap.walkPhase) * 0.35;
      pm2.legL.rotation.x = sw;
      pm2.legR.rotation.x = -sw;
    }

    // Update Rival Boss & Boss Shockwave Rings
    if (s.boss) {
      const boss = s.boss;
      boss.orbitAngle += dt * (0.55 + s.venueIdx * 0.12);
      boss.x = Math.sin(boss.orbitAngle) * 10.5;
      boss.z = -5.0 + Math.cos(boss.orbitAngle * 1.3) * 5.2;
      boss.mesh.root.position.set(boss.x, Math.sin(s.elapsed * 3) * 0.16, boss.z);
      boss.mesh.root.rotation.y = Math.atan2(p.x - boss.x, p.z - boss.z);
      boss.mesh.shieldRing.rotation.z += dt * 1.8;
      boss.mesh.crown.rotation.y += dt * 2.5;
      if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt);

      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        boss.attackTimer = Math.max(1.5, 2.7 - s.venueIdx * 0.3);
        const rGeo = new THREE.RingGeometry(0.85, 1.35, 32);
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xff3b55,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const rMesh = new THREE.Mesh(rGeo, rMat);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.set(boss.x, 0.25, boss.z);
        this.scene.add(rMesh);

        s.bossRings.push({
          x: boss.x,
          z: boss.z,
          radius: 1.1,
          speed: 7.2 + s.venueIdx * 1.1,
          maxRadius: 14.5,
          hit: false,
          mesh: rMesh,
        });
      }
    }

    for (let i = s.bossRings.length - 1; i >= 0; i--) {
      const r = s.bossRings[i];
      r.radius += r.speed * dt;
      const sc = r.radius / 1.1;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = clamp(1 - r.radius / r.maxRadius, 0, 1) * 0.85;

      const dp = distXZ(p.x, p.z, r.x, r.z);
      if (!r.hit && Math.abs(dp - r.radius) < 0.72) {
        r.hit = true;
        this.damagePlayer("💥 ¡ONDA RIVAL! -1 ❤️");
      }

      if (r.radius >= r.maxRadius) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        s.bossRings.splice(i, 1);
      }
    }

    // Particles & Popups
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.vy -= 12 * dt;
      pt.obj.position.x += pt.vx * dt;
      pt.obj.position.y += pt.vy * dt;
      pt.obj.position.z += pt.vz * dt;
      if (pt.obj.position.y < 0.2) {
        pt.obj.position.y = 0.2;
        pt.vy *= -0.45;
      }
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.obj);
        if (pt.ownGeo) pt.obj.geometry.dispose();
        pt.obj.material.dispose();
        s.particles.splice(i, 1);
      } else {
        pt.obj.material.opacity = clamp(pt.life / pt.maxLife, 0, 1);
      }
    }

    for (let i = s.popups.length - 1; i >= 0; i--) {
      const pop = s.popups[i];
      pop.sprite.position.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) {
        this.scene.remove(pop.sprite);
        pop.sprite.material.map.dispose();
        pop.sprite.material.dispose();
        s.popups.splice(i, 1);
      } else {
        pop.sprite.material.opacity = clamp(pop.life / pop.maxLife, 0, 1);
      }
    }

    this.updateCamera(dt);
    this.emitHud();
  }

  updateStageVisuals() {
    if (!this.venueEnv) return;
    const t = this.state.elapsed;
    const isSolo = this.state.soloTimer > 0;
    const { eqMeshes, spotlightCones, ampSpeakerGroups, stageLightL, stageLightR } = this.venueEnv;

    for (let i = 0; i < eqMeshes.length; i++) {
      const lvl = this.state.mode === "playing" ? this.sound.eqLevels[i] : 0.25 + Math.sin(t * 4 + i * 0.5) * 0.18;
      const sy = Math.max(0.4, lvl * 6.5);
      eqMeshes[i].scale.y = sy;
      eqMeshes[i].position.y = 1.4 + sy * 0.5;
    }

    const beat = this.state.mode === "playing" ? this.sound.eqLevels[0] : 0.25 + Math.sin(t * 6) * 0.15;
    for (const pair of ampSpeakerGroups) {
      const sc = 1 + beat * 0.18;
      pair[0].scale.set(sc, sc, 1);
      pair[1].scale.set(sc, sc, 1);
    }

    for (const sc of spotlightCones) {
      sc.mesh.rotation.z = Math.sin(t * 1.15 + sc.phase) * 0.42;
      sc.mesh.rotation.x = 0.48 + Math.cos(t * 0.8 + sc.phase) * 0.16;
      if (isSolo) {
        sc.mat.color.setHSL((t * 0.7 + sc.phase * 0.15) % 1, 1, 0.58);
        sc.mat.opacity = 0.13;
      } else {
        sc.mat.color.setHex(sc.baseColor);
        sc.mat.opacity = 0.08;
      }
    }

    stageLightL.intensity = 22 + beat * 18;
    stageLightR.intensity = 22 + beat * 18;
  }

  updateCamera(dt) {
    const p = this.state.player;
    const cfg = this.cameraModes[this.camModeIdx];
    const portraitBoost = this.camera.aspect < 1 ? (1 - this.camera.aspect) * 18 : 0;
    const desiredFov = cfg.fov + portraitBoost + (p.dashTimer > 0 ? 5 : 0);

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov += (desiredFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }

    const extraBack = this.camera.aspect < 1 ? 3.5 : 0;
    const targetX = clamp(p.x * 0.78 + p.vx * 0.08, -14, 14);
    const targetY = cfg.offsetY + extraBack * 0.65;
    const targetZ = clamp(p.z * 0.82 + cfg.offsetZ + extraBack, -2, 32);

    const smooth = Math.min(1, dt * 6.5);
    this.camera.position.x += (targetX - this.camera.position.x) * smooth;
    this.camera.position.y += (targetY - this.camera.position.y) * smooth;
    this.camera.position.z += (targetZ - this.camera.position.z) * smooth;

    if (this.state.shakeTimer > 0) {
      this.camera.position.x += (Math.random() * 2 - 1) * this.state.shakeAmp;
      this.camera.position.y += (Math.random() * 2 - 1) * this.state.shakeAmp;
    }

    this.camera.lookAt(p.x * 0.82, 0.8, p.z * 0.82 + cfg.lookAheadZ);
  }

  emitHud() {
    if (!this.callbacks.onHud) return;
    const s = this.state;
    const venue = VENUES[s.venueIdx];
    this.callbacks.onHud({
      score: s.score,
      combo: s.combo,
      fama: this.save.data.fama + s.famaEarned,
      hearts: s.hearts,
      maxHearts: s.maxHearts,
      timeLeft: s.timeLeft,
      caught: s.caught,
      goalFans: s.playType === "tour" ? venue.goalFans : null,
      level: s.level,
      hype: s.hype,
      soloTimer: s.soloTimer,
      riffCd: s.player.riffCd,
      dashCd: s.player.dashCd,
      damageFlash: s.damageFlash,
      boss: s.boss
        ? { name: s.boss.name, hp: s.boss.hp, maxHp: s.boss.maxHp }
        : null,
      beatPhase: this.sound.getBeatPhase(),
    });
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.loop);
  }
}
