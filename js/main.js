import { SaveManager } from "./config.js";
import { SoundEngine } from "./audio.js";
import { Game3D } from "./game.js";
import { UIController } from "./ui.js";

const viewportEl = document.getElementById("viewport");
const webglErrorEl = document.getElementById("webglError");

try {
  const saveManager = new SaveManager();
  const sound = new SoundEngine();

  let ui = null;

  const game = new Game3D({
    viewportEl,
    saveManager,
    sound,
    callbacks: {
      onHud: (data) => ui && ui.updateHud(data),
      onBanner: (text) => ui && ui.showBanner(text),
      onBeatJudge: (acc) => ui && ui.showBeatJudge(acc),
      onStageClear: (res) => ui && ui.showStageClear(res),
      onGameOver: (res) => ui && ui.showGameOver(res),
    },
  });

  ui = new UIController({ saveManager, sound, game });

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "Space"
    ) {
      e.preventDefault();
    }

    if (code === "KeyW" || code === "ArrowUp") game.input.keyUp = true;
    if (code === "KeyS" || code === "ArrowDown") game.input.keyDown = true;
    if (code === "KeyA" || code === "ArrowLeft") game.input.keyLeft = true;
    if (code === "KeyD" || code === "ArrowRight") game.input.keyRight = true;

    if (code === "Space") {
      if (game.state.mode === "start") ui.launchMatch();
      else game.triggerRiff(null, null, true);
    }
    if (code === "Enter" && (game.state.mode === "start" || game.state.mode === "gameover")) {
      ui.launchMatch();
    }
    if (code === "ShiftLeft" || code === "ShiftRight") {
      game.triggerDash();
    }
    if (code === "KeyE" || code === "KeyQ") {
      game.activateSolo();
    }
    if (code === "KeyC") {
      const name = game.cycleCamera();
      ui.showBanner(`🎥 Cámara: ${name}`, 1.3);
    }
    if (code === "KeyP" || code === "Escape") {
      if (game.state.mode === "playing" || game.state.mode === "paused") {
        ui.togglePause();
      }
    }
    if (code === "KeyM") {
      ui.toggleMute();
    }
    if (code === "KeyR" && (game.state.mode === "paused" || game.state.mode === "gameover")) {
      ui.launchMatch();
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "KeyW" || code === "ArrowUp") game.input.keyUp = false;
    if (code === "KeyS" || code === "ArrowDown") game.input.keyDown = false;
    if (code === "KeyA" || code === "ArrowLeft") game.input.keyLeft = false;
    if (code === "KeyD" || code === "ArrowRight") game.input.keyRight = false;
  });

  window.addEventListener("blur", () => {
    game.input.keyUp = false;
    game.input.keyDown = false;
    game.input.keyLeft = false;
    game.input.keyRight = false;
    game.input.joyX = 0;
    game.input.joyZ = 0;
  });
} catch (err) {
  webglErrorEl.textContent =
    "No se pudo iniciar WebGL 3D en este navegador. Prueba activando la aceleración por hardware.";
  webglErrorEl.classList.remove("hidden");
  console.error(err);
}
