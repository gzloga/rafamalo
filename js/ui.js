import { GUITARS, UPGRADES, VENUES } from "./config.js";

const QUALITY_LABELS = {
  high: "Alta",
  medium: "Media",
  low: "Baja",
};

export class UIController {
  constructor({ saveManager, sound, game }) {
    this.save = saveManager;
    this.sound = sound;
    this.game = game;
    this.selectedPlayType = "tour";
    this.selectedVenueIdx = 0;
    this.bannerTimeout = null;
    this.beatFeedbackTimeout = null;

    this.els = {
      hudScore: document.getElementById("hudScore"),
      hudCombo: document.getElementById("hudCombo"),
      hudFama: document.getElementById("hudFama"),
      hudHearts: document.getElementById("hudHearts"),
      hudTime: document.getElementById("hudTime"),
      hudObjective: document.getElementById("hudObjective"),
      hypeBox: document.getElementById("hypeBox"),
      hypeTitle: document.getElementById("hypeTitle"),
      hypePct: document.getElementById("hypePct"),
      hypeFill: document.getElementById("hypeFill"),
      beatCursor: document.getElementById("beatCursor"),
      beatFeedback: document.getElementById("beatFeedback"),
      bossHud: document.getElementById("bossHud"),
      bossName: document.getElementById("bossName"),
      bossHpText: document.getElementById("bossHpText"),
      bossHpFill: document.getElementById("bossHpFill"),
      damageVignette: document.getElementById("damageVignette"),
      stageBanner: document.getElementById("stageBanner"),
      touchLayer: document.getElementById("touchLayer"),
      joystickZone: document.getElementById("joystickZone"),
      joystickBase: document.getElementById("joystickBase"),
      joystickKnob: document.getElementById("joystickKnob"),
      touchRiff: document.getElementById("touchRiff"),
      touchDash: document.getElementById("touchDash"),
      touchSolo: document.getElementById("touchSolo"),
      startOverlay: document.getElementById("startOverlay"),
      shopOverlay: document.getElementById("shopOverlay"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      stageClearOverlay: document.getElementById("stageClearOverlay"),
      gameOverOverlay: document.getElementById("gameOverOverlay"),
      venueSelector: document.getElementById("venueSelector"),
      menuFamaPill: document.getElementById("menuFamaPill"),
      shopFamaPill: document.getElementById("shopFamaPill"),
      startBest: document.getElementById("startBest"),
      shopGuitars: document.getElementById("shopGuitars"),
      shopUpgrades: document.getElementById("shopUpgrades"),
      btnModeTour: document.getElementById("btnModeTour"),
      btnModeEndless: document.getElementById("btnModeEndless"),
      btnOpenShop: document.getElementById("btnOpenShop"),
      btnCloseShop: document.getElementById("btnCloseShop"),
      btnStart: document.getElementById("btnStart"),
      coverFrame: document.getElementById("coverFrame"),
      coverArt: document.getElementById("coverArt"),
      btnCamera: document.getElementById("btnCamera"),
      btnQuality: document.getElementById("btnQuality"),
      btnPauseQuality: document.getElementById("btnPauseQuality"),
      btnMute: document.getElementById("btnMute"),
      btnPause: document.getElementById("btnPause"),
      btnResume: document.getElementById("btnResume"),
      btnRestartPause: document.getElementById("btnRestartPause"),
      btnMenuPause: document.getElementById("btnMenuPause"),
      scTitle: document.getElementById("scTitle"),
      scSubtitle: document.getElementById("scSubtitle"),
      scScore: document.getElementById("scScore"),
      scFama: document.getElementById("scFama"),
      scCaught: document.getElementById("scCaught"),
      scCombo: document.getElementById("scCombo"),
      btnNextVenue: document.getElementById("btnNextVenue"),
      btnClearShop: document.getElementById("btnClearShop"),
      btnClearMenu: document.getElementById("btnClearMenu"),
      goScore: document.getElementById("goScore"),
      goFama: document.getElementById("goFama"),
      goCaught: document.getElementById("goCaught"),
      goComboBest: document.getElementById("goComboBest"),
      newRecordBanner: document.getElementById("newRecordBanner"),
      btnPlayAgain: document.getElementById("btnPlayAgain"),
      btnGoShop: document.getElementById("btnGoShop"),
      btnGoMenu: document.getElementById("btnGoMenu"),
    };

    this.hudCache = {
      score: "",
      combo: "",
      fama: "",
      hearts: -1,
      time: "",
      timeDanger: false,
      objective: "",
      hypePct: "",
    };

    this.isTouchDevice =
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      (navigator.maxTouchPoints || 0) > 0;

    this.bindEvents();
    this.bindTouchControls();
    this.refreshMenus();
  }

  bindEvents() {
    const e = this.els;

    e.btnModeTour.addEventListener("click", () => {
      this.sound.playUiClick();
      this.selectedPlayType = "tour";
      e.btnModeTour.classList.add("active");
      e.btnModeEndless.classList.remove("active");
    });

    e.btnModeEndless.addEventListener("click", () => {
      this.sound.playUiClick();
      this.selectedPlayType = "endless";
      e.btnModeEndless.classList.add("active");
      e.btnModeTour.classList.remove("active");
    });

    e.btnStart.addEventListener("click", () => this.launchMatch());
    e.coverFrame.addEventListener("click", () => this.launchMatch());

    e.btnOpenShop.addEventListener("click", () => this.openShop());
    e.btnClearShop.addEventListener("click", () => this.openShop());
    e.btnGoShop.addEventListener("click", () => this.openShop());
    e.btnCloseShop.addEventListener("click", () => {
      this.sound.playUiClick();
      e.shopOverlay.classList.add("hidden");
      e.startOverlay.classList.remove("hidden");
      this.refreshMenus();
    });

    e.btnCamera.addEventListener("click", () => {
      this.sound.playUiClick();
      const name = this.game.cycleCamera();
      this.showBanner(`🎥 Cámara: ${name}`, 1.3);
    });

    const onQualityClick = () => {
      this.sound.playUiClick();
      const q = this.game.cycleQuality();
      this.updateQualityLabel();
      this.showBanner(`⚙️ Calidad 3D: ${QUALITY_LABELS[q]}`, 1.4);
    };
    e.btnQuality.addEventListener("click", onQualityClick);
    e.btnPauseQuality.addEventListener("click", onQualityClick);

    e.btnMute.addEventListener("click", () => this.toggleMute());
    e.btnPause.addEventListener("click", () => this.togglePause());
    e.btnResume.addEventListener("click", () => this.togglePause());

    e.btnRestartPause.addEventListener("click", () => this.launchMatch());
    e.btnPlayAgain.addEventListener("click", () => this.launchMatch());

    e.btnNextVenue.addEventListener("click", () => {
      if (this.selectedVenueIdx + 1 < VENUES.length) {
        this.selectedVenueIdx += 1;
      }
      this.launchMatch();
    });

    const goHome = () => {
      this.sound.playUiClick();
      this.game.state.mode = "start";
      this.hideAllOverlays();
      e.startOverlay.classList.remove("hidden");
      e.touchLayer.classList.add("hidden");
      this.refreshMenus();
    };
    e.btnMenuPause.addEventListener("click", goHome);
    e.btnClearMenu.addEventListener("click", goHome);
    e.btnGoMenu.addEventListener("click", goHome);
  }

  bindTouchControls() {
    const e = this.els;
    let joyPointerId = null;
    const maxRadius = 42;

    const updateJoy = (clientX, clientY) => {
      const rect = e.joystickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      e.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.game.input.joyX = dx / maxRadius;
      this.game.input.joyZ = dy / maxRadius;
    };

    const resetJoy = () => {
      joyPointerId = null;
      e.joystickKnob.style.transform = "translate(0px, 0px)";
      this.game.input.joyX = 0;
      this.game.input.joyZ = 0;
    };

    e.joystickZone.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.isTouchDevice = true;
      if (joyPointerId !== null) return;
      joyPointerId = ev.pointerId;
      try {
        e.joystickZone.setPointerCapture(ev.pointerId);
      } catch (_) {}
      updateJoy(ev.clientX, ev.clientY);
    });

    e.joystickZone.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== joyPointerId) return;
      ev.preventDefault();
      updateJoy(ev.clientX, ev.clientY);
    });

    const endJoy = (ev) => {
      if (ev.pointerId !== joyPointerId) return;
      ev.preventDefault();
      resetJoy();
    };
    e.joystickZone.addEventListener("pointerup", endJoy);
    e.joystickZone.addEventListener("pointercancel", endJoy);

    e.touchRiff.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.game.triggerRiff(null, null, true);
    });

    e.touchDash.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.game.triggerDash();
    });

    e.touchSolo.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.game.activateSolo();
    });
  }

  hideAllOverlays() {
    this.els.startOverlay.classList.add("hidden");
    this.els.shopOverlay.classList.add("hidden");
    this.els.pauseOverlay.classList.add("hidden");
    this.els.stageClearOverlay.classList.add("hidden");
    this.els.gameOverOverlay.classList.add("hidden");
  }

  launchMatch() {
    this.hideAllOverlays();
    if (this.isTouchDevice) {
      this.els.touchLayer.classList.remove("hidden");
    }
    this.game.startMatch(this.selectedPlayType, this.selectedVenueIdx);
  }

  togglePause() {
    const mode = this.game.state.mode;
    if (mode === "playing") {
      this.game.pause();
      this.updateQualityLabel();
      this.els.pauseOverlay.classList.remove("hidden");
      this.els.touchLayer.classList.add("hidden");
    } else if (mode === "paused") {
      this.game.resume();
      this.els.pauseOverlay.classList.add("hidden");
      if (this.isTouchDevice) this.els.touchLayer.classList.remove("hidden");
    }
  }

  toggleMute() {
    this.sound.init();
    this.sound.setMuted(!this.sound.muted);
    this.els.btnMute.textContent = this.sound.muted ? "🔇" : "🔊";
  }

  updateQualityLabel() {
    this.els.btnPauseQuality.textContent = `Calidad: ${QUALITY_LABELS[this.game.quality] || "Media"}`;
  }

  openShop() {
    this.sound.playUiClick();
    this.hideAllOverlays();
    this.renderShop();
    this.els.shopOverlay.classList.remove("hidden");
  }

  refreshMenus() {
    const data = this.save.data;
    this.els.menuFamaPill.textContent = `★ ${data.fama} Fama`;
    this.els.startBest.textContent = String(data.bestScore);
    this.updateQualityLabel();

    this.els.venueSelector.innerHTML = "";
    VENUES.forEach((v, idx) => {
      const unlocked = data.unlockedVenues.includes(v.id);
      const btn = document.createElement("button");
      btn.className = `venue-btn${idx === this.selectedVenueIdx ? " selected" : ""}`;
      btn.disabled = !unlocked;
      btn.innerHTML = `<span class="v-title">${unlocked ? "🎤" : "🔒"} ${v.name}</span><span class="v-sub">${unlocked ? v.subtitle : "Desbloquea en Gira"}</span>`;
      btn.addEventListener("click", () => {
        if (!unlocked) return;
        this.sound.playUiClick();
        this.selectedVenueIdx = idx;
        this.game.loadVenue(idx);
        this.refreshMenus();
      });
      this.els.venueSelector.appendChild(btn);
    });
  }

  renderShop() {
    const data = this.save.data;
    this.els.shopFamaPill.textContent = `★ ${data.fama} Fama`;

    // Guitars
    this.els.shopGuitars.innerHTML = "";
    for (const g of GUITARS) {
      const owned = data.ownedGuitars.includes(g.id);
      const equipped = data.equippedGuitar === g.id;
      const card = document.createElement("div");
      card.className = `shop-item${equipped ? " equipped" : ""}`;

      const info = document.createElement("div");
      info.className = "shop-item-info";
      info.innerHTML = `<strong>🎸 ${g.name}</strong><span>${g.desc}</span>`;

      const btn = document.createElement("button");
      btn.className = `shop-buy-btn${owned ? " equip" : ""}`;
      if (equipped) {
        btn.textContent = "Equipada";
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = "Equipar";
      } else {
        btn.textContent = `★ ${g.cost}`;
        btn.disabled = data.fama < g.cost;
      }

      btn.addEventListener("click", () => {
        if (this.save.buyOrEquipGuitar(g.id)) {
          this.sound.playPowerup();
          this.game.rebuildPlayerMesh();
          this.renderShop();
        }
      });

      card.append(info, btn);
      this.els.shopGuitars.appendChild(card);
    }

    // Upgrades
    this.els.shopUpgrades.innerHTML = "";
    for (const u of UPGRADES) {
      const lvl = data.upgrades[u.id] || 0;
      const maxed = lvl >= u.maxLevel;
      const cost = this.save.getUpgradeCost(u.id);

      const card = document.createElement("div");
      card.className = "shop-item";

      const info = document.createElement("div");
      info.className = "shop-item-info";
      info.innerHTML = `<strong>${u.name} (Nv.${lvl}/${u.maxLevel})</strong><span>${u.desc}</span>`;

      const btn = document.createElement("button");
      btn.className = "shop-buy-btn";
      if (maxed) {
        btn.textContent = "MÁX";
        btn.disabled = true;
      } else {
        btn.textContent = `★ ${cost}`;
        btn.disabled = data.fama < cost;
      }

      btn.addEventListener("click", () => {
        if (this.save.buyUpgrade(u.id)) {
          this.sound.playPowerup();
          this.renderShop();
        }
      });

      card.append(info, btn);
      this.els.shopUpgrades.appendChild(card);
    }
  }

  showBanner(text, duration = 2.3) {
    this.els.stageBanner.textContent = text;
    this.els.stageBanner.classList.add("visible");
    clearTimeout(this.bannerTimeout);
    this.bannerTimeout = setTimeout(() => {
      this.els.stageBanner.classList.remove("visible");
    }, duration * 1000);
  }

  showBeatJudge(accuracy) {
    const fb = this.els.beatFeedback;
    fb.classList.remove("perfect", "good");
    if (accuracy === "perfect") {
      fb.textContent = "¡PERFECTO!";
      fb.classList.add("perfect");
    } else if (accuracy === "good") {
      fb.textContent = "¡BIEN!";
      fb.classList.add("good");
    } else {
      fb.textContent = "AL COMPÁS";
    }
    clearTimeout(this.beatFeedbackTimeout);
    this.beatFeedbackTimeout = setTimeout(() => {
      fb.classList.remove("perfect", "good");
      fb.textContent = "AL COMPÁS";
    }, 450);
  }

  updateHud(d) {
    const e = this.els;

    const scoreStr = String(d.score);
    if (this.hudCache.score !== scoreStr) {
      e.hudScore.textContent = scoreStr;
      this.hudCache.score = scoreStr;
    }

    const comboStr = `x${d.combo}`;
    if (this.hudCache.combo !== comboStr) {
      e.hudCombo.textContent = comboStr;
      e.hudCombo.classList.toggle("active", d.combo > 1);
      this.hudCache.combo = comboStr;
    }

    const famaStr = `★ ${d.fama}`;
    if (this.hudCache.fama !== famaStr) {
      e.hudFama.textContent = famaStr;
      this.hudCache.fama = famaStr;
    }

    if (this.hudCache.hearts !== d.hearts) {
      let html = "";
      for (let i = 0; i < d.maxHearts; i++) {
        html += `<span class="heart-icon${i >= d.hearts ? " lost" : ""}">❤️</span>`;
      }
      e.hudHearts.innerHTML = html;
      this.hudCache.hearts = d.hearts;
    }

    const timeVal = Math.ceil(d.timeLeft);
    const timeStr = String(timeVal);
    const timeDanger = timeVal <= 10;
    if (this.hudCache.time !== timeStr || this.hudCache.timeDanger !== timeDanger) {
      e.hudTime.textContent = timeStr;
      e.hudTime.classList.toggle("danger", timeDanger);
      this.hudCache.time = timeStr;
      this.hudCache.timeDanger = timeDanger;
    }

    const objStr = d.goalFans !== null
      ? `${Math.min(d.caught, d.goalFans)} / ${d.goalFans} Fans`
      : `Nv.${d.level} · ${d.caught} Fans`;
    if (this.hudCache.objective !== objStr) {
      e.hudObjective.textContent = objStr;
      this.hudCache.objective = objStr;
    }

    const isSolo = d.soloTimer > 0;
    const pct = isSolo ? Math.round((d.soloTimer / 8.0) * 100) : Math.round(d.hype);
    const pctStr = isSolo ? `${d.soloTimer.toFixed(1)}s` : `${pct}%`;
    if (this.hudCache.hypePct !== pctStr) {
      e.hypeBox.classList.toggle("solo", isSolo);
      e.hypeBox.classList.toggle("ready", !isSolo && d.hype >= 100);
      e.hypeTitle.textContent = isSolo ? "¡SOLO x2!" : d.hype >= 100 ? "¡LISTO [E]!" : "SOLO";
      e.hypePct.textContent = pctStr;
      e.hypeFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      this.hudCache.hypePct = pctStr;
    }

    // Touch buttons visual state
    e.touchRiff.classList.toggle("cooldown", d.riffCd > 0.05);
    e.touchDash.classList.toggle("cooldown", d.dashCd > 0.05);
    e.touchSolo.classList.toggle("locked", isSolo || d.hype < 100);

    // Rhythm Beat Cursor (centered at 50% when beatPhase is 0 / 1)
    const centered = (d.beatPhase + 0.5) % 1;
    e.beatCursor.style.left = `${centered * 100}%`;

    // Boss HP Bar
    if (d.boss) {
      e.bossHud.classList.remove("hidden");
      e.bossName.textContent = d.boss.name;
      const hpPct = Math.max(0, Math.round((d.boss.hp / d.boss.maxHp) * 100));
      e.bossHpText.textContent = `${d.boss.hp}/${d.boss.maxHp}`;
      e.bossHpFill.style.width = `${hpPct}%`;
    } else {
      e.bossHud.classList.add("hidden");
    }

    e.damageVignette.style.opacity = String(d.damageFlash * 0.72);
  }

  showStageClear(res) {
    this.els.touchLayer.classList.add("hidden");
    this.els.scTitle.textContent = `¡${res.venue.name.toUpperCase()} CONQUISTADO!`;
    this.els.scSubtitle.textContent = res.hasNextVenue
      ? "¡Has derrotado al jefe rival y desbloqueado el siguiente escenario!"
      : "¡Eres la leyenda absoluta de toda la gira!";
    this.els.scScore.textContent = String(res.score);
    this.els.scFama.textContent = `+${res.famaEarned} ★`;
    this.els.scCaught.textContent = String(res.caught);
    this.els.scCombo.textContent = `x${res.bestCombo}`;
    this.els.btnNextVenue.classList.toggle("hidden", !res.hasNextVenue);
    this.els.stageClearOverlay.classList.remove("hidden");
  }

  showGameOver(res) {
    this.els.touchLayer.classList.add("hidden");
    this.els.goScore.textContent = String(res.score);
    this.els.goFama.textContent = `+${res.famaEarned} ★`;
    this.els.goCaught.textContent = String(res.caught);
    this.els.goComboBest.textContent = `x${res.bestCombo} · ${res.bestScore}`;
    this.els.newRecordBanner.classList.toggle("hidden", !res.isNewRecord);
    this.els.gameOverOverlay.classList.remove("hidden");
  }
}
