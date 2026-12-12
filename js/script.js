document.documentElement.classList.add("js");

const menuButton = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

if (menuButton && mainNav) {
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!open));
    mainNav.classList.toggle("open", !open);
  });

  mainNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      mainNav.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });
}

document.querySelectorAll('[data-placeholder]').forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
  });
  link.setAttribute("aria-disabled", "true");
  link.title = "Placeholder - replace with the final URL";
});

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}

const stageTabs = [...document.querySelectorAll(".stage-tab")];
const stageScenes = [...document.querySelectorAll(".stage-scene")];
const player = document.querySelector("#gamePlayer");
const stageView = document.querySelector(".stage-view");
const discoveryFlash = document.querySelector("#discoveryFlash");
const prompt = document.querySelector("#interactionPrompt");
const prevStage = document.querySelector("#prevStage");
const doorContinue = document.querySelector("#doorContinue");
const stageName = document.querySelector("#stageName");
const progressText = document.querySelector("#progressText");
const progressBar = document.querySelector("#progressBar");
const stageDots = [...document.querySelectorAll(".stage-dots span")];
const gameIntro = document.querySelector("#gameIntro");
const stageRecap = document.querySelector("#stageRecap");
const recapEyebrow = document.querySelector("#recapEyebrow");
const recapTitle = document.querySelector("#recapTitle");
const recapText = document.querySelector("#recapText");
const recapContinue = document.querySelector("#recapContinue");
const recapHome = document.querySelector("#recapHome");
const startGame = document.querySelector("#startGame");

const stageStarts = {
  1: { x: 150, y: 0.78 },
  2: { x: 150, y: 0.78 },
  3: { x: 150, y: 0.78 },
  4: { x: 150, y: 0.78 },
  5: { x: 150, y: 0.78 }
};

let currentStage = 1;
let highestUnlocked = 1;
let playerX = stageStarts[1].x;
let playerY = 0;
let cameraX = 0;
let jumpOffset = 0;
let jumpVelocity = 0;
let jumpRequested = false;
let lastViewHeight = stageView?.clientHeight || 560;
let targetPoint = null;
let targetElement = null;
let pendingDestination = null;
let lastFrame = performance.now();
const keys = new Set();
const infoFound = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };
const completedStages = new Set();

function closeInfoPanels() {
  document.querySelectorAll(".info-panel.open").forEach((panel) => {
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
  });
  player?.classList.remove("discovery-open");
}

function activeScene() {
  return document.querySelector(`.stage-scene[data-panel="${currentStage}"]`);
}

function percentRect(element) {
  const x = parseFloat(element.style.getPropertyValue("--x")) || 0;
  const y = parseFloat(element.style.getPropertyValue("--y")) || 0;
  const w = parseFloat(element.style.getPropertyValue("--w")) || 6;
  const h = parseFloat(element.style.getPropertyValue("--h")) || 12;
  return {
    x: x * 20,
    y: y * (stageView?.clientHeight || 560) / 100,
    w: w * 20,
    h: h * (stageView?.clientHeight || 560) / 100
  };
}

function percentPoint(element) {
  const x = parseFloat(element.style.getPropertyValue("--x")) || 0;
  const y = parseFloat(element.style.getPropertyValue("--y")) || 0;
  return { x: x * 20, y: y * (stageView?.clientHeight || 560) / 100 };
}

function positionPlayer() {
  if (!player) return;
  player.style.left = `${playerX - cameraX}px`;
  player.style.top = `${playerY - jumpOffset}px`;
}

function resetPlayer() {
  const start = stageStarts[currentStage];
  playerX = start.x;
  playerY = (stageView?.clientHeight || 560) * start.y;
  cameraX = 0;
  jumpOffset = 0;
  jumpVelocity = 0;
  targetPoint = null;
  targetElement = null;
  if (activeScene()) activeScene().style.transform = "translate3d(0, 0, 0)";
  positionPlayer();
}

const requiredDiscoveries = { 1: 1, 2: 3, 3: 4, 4: 3, 5: 4 };

function requiredInfoMet() {
  return infoFound[currentStage].size >= requiredDiscoveries[currentStage];
}

function discoveryProgressMessage() {
  const locations = {
    1: "the story marker",
    2: "all three education locations",
    3: "all four skill stations",
    4: "all three project locations",
    5: "all four interest and goal locations"
  };
  return `Discover ${locations[currentStage]} to unlock the door`;
}

function stageDoor() {
  return activeScene()?.querySelector(".game-door");
}

function updateDoorState() {
  const door = stageDoor();
  if (!door) return;
  const unlocked = requiredInfoMet();
  door.classList.toggle("locked", !unlocked);
  door.classList.toggle("unlocked", unlocked);
  if (doorContinue) {
    doorContinue.disabled = !unlocked;
    doorContinue.textContent = currentStage === 5
      ? (unlocked ? "View final discovery ★" : discoveryProgressMessage())
      : (unlocked ? "Enter next world →" : discoveryProgressMessage());
  }
}

function updateProgress() {
  if (progressText) progressText.textContent = `${highestUnlocked} / 5`;
  if (progressBar) progressBar.style.width = `${highestUnlocked * 20}%`;
  stageDots.forEach((dot, index) => dot.classList.toggle("active", index < highestUnlocked));
  stageTabs.forEach((tab) => {
    const stage = Number(tab.dataset.stage);
    const locked = stage > highestUnlocked;
    const complete = completedStages.has(stage);
    tab.disabled = locked;
    tab.classList.toggle("locked", locked);
    tab.classList.toggle("complete", complete);
    const status = tab.querySelector("small");
    if (status) status.textContent = complete ? "✓" : locked ? "🔒" : "●";
  });
  if (stageName) stageName.textContent = activeScene()?.dataset.name || "Adventure";
  if (prevStage) prevStage.disabled = currentStage === 1;
}

function showStage(stage) {
  stage = Math.max(1, Math.min(5, stage));
  if (stage > highestUnlocked) return;
  currentStage = stage;
  stageTabs.forEach((tab) => tab.classList.toggle("active", Number(tab.dataset.stage) === currentStage));
  stageScenes.forEach((scene) => scene.classList.toggle("active", Number(scene.dataset.panel) === currentStage));
  closeInfoPanels();
  resetPlayer();
  stageView?.classList.remove("scene-arrive");
  void stageView?.offsetWidth;
  stageView?.classList.add("scene-arrive");
  updateDoorState();
  updateProgress();
}

function openInfo(panelId) {
  const panel = document.querySelector(`#${panelId}`);
  if (!panel) return;
  closeInfoPanels();
  player?.classList.add("discovery-open");
  player?.classList.add("interacting");
  window.setTimeout(() => player?.classList.remove("interacting"), 800);
  if (discoveryFlash && player) {
    discoveryFlash.style.left = `${playerX - cameraX}px`;
    discoveryFlash.style.top = `${playerY - (stageView?.clientHeight || 560) * 0.08}px`;
    discoveryFlash.classList.remove("play");
    void discoveryFlash.offsetWidth;
    discoveryFlash.classList.add("play");
  }
  panel.classList.add("open");
  panel.setAttribute("aria-hidden", "false");
  panel.style.left = `${cameraX}px`;
  panel.style.width = `${stageView?.clientWidth || 900}px`;
  infoFound[currentStage].add(panelId);
  updateDoorState();
  updateProgress();
}

function nearestInteractable(maxDistance = 100) {
  const scene = activeScene();
  if (!scene) return null;
  const candidates = [...scene.querySelectorAll(".game-object,.game-door")];
  let nearest = null;
  let nearestDistance = maxDistance;
  candidates.forEach((element) => {
    const point = percentPoint(element);
    const distance = Math.hypot(playerX - point.x, playerY - point.y);
    if (distance < nearestDistance) {
      nearest = element;
      nearestDistance = distance;
    }
  });
  return nearest;
}

function interact(element = nearestInteractable()) {
  if (!element) return;
  if (element.classList.contains("game-object")) {
    openInfo(`panel-${element.dataset.panelTarget}`);
  } else if (element.classList.contains("game-door")) {
    if (!requiredInfoMet()) {
      if (prompt) {
        prompt.textContent = discoveryProgressMessage();
        prompt.classList.add("visible");
      }
      return;
    }
    useDoor(element);
  }
}

function useDoor(door) {
  const destination = door.dataset.door;
  pendingDestination = destination === "complete" ? "complete" : Number(destination);
  showStageRecap();
}

const stageDiscoveries = {
  1: {
    title: "You discovered Rahila's story",
    text: "<p>Rahila Babayeva is an Information Technology student at ADA University who enjoys discovering new things, learning new skills, and challenging herself.</p><p>She is especially interested in technology because it combines creativity, logical thinking, and problem-solving. Her learning journey continues as she explores new ideas, programming languages, and cultures.</p>"
  },
  2: {
    title: "You explored Rahila's education",
    text: "<p>You visited Gymnasium named after Suleyman Rustam, discovered Rahila's DIM university entrance examination score of 668, and entered the ADA University campus.</p><p>Rahila is currently studying Information Technology at ADA University, where she is developing her understanding of technology and programming.</p>"
  },
  3: {
    title: "You explored Rahila's skills",
    text: "<p>You explored four stations: Python programming, Microsoft Excel, logical thinking and problem-solving, and language learning.</p><p>Rahila is developing her technical abilities, learning Spanish, and continuing to build her knowledge.</p>"
  },
  4: {
    title: "You visited Rahila's three projects",
    text: "<p><strong>Logic Gates:</strong> Rahila explored AND, OR, and NOT gates, their inputs and outputs, and the foundations of digital logic.</p><p><strong>Hour of Code:</strong> She introduced schoolchildren to basic programming and algorithmic thinking, practicing clear communication.</p><p><strong>Robotics:</strong> She wrote code for a robot that follows a black line and learned how sensors and programming can guide movement.</p>"
  },
  5: {
    title: "Journey Completed – What You Discovered About Rahila",
    text: "<p>Congratulations! You have explored my world and discovered different parts of my journey.</p><p>During this adventure, you learned about:</p><ul><li>My educational journey, from Gymnasium named after Suleyman Rustam to ADA University.</li><li>My interest in Information Technology and programming.</li><li>My developing skills in Python and Excel.</li><li>My university projects in digital logic, teaching programming, and robotics.</li><li>My interests in books, movies and series including <em>Breaking Bad</em>, Spanish, and different cultures.</li><li>My future goals of studying abroad, joining exchange programs, and exploring the world.</li></ul><p>But this is only one part of my story. I am still learning, experimenting, and discovering new opportunities.</p><p><strong>Thank you for exploring my journey!</strong></p>"
  }
};

function showStageRecap() {
  const finalStage = currentStage === 5;
  const discovery = stageDiscoveries[currentStage];
  if (!stageRecap || !discovery) return;
  if (finalStage) {
    completedStages.add(5);
    updateProgress();
  }
  recapEyebrow.textContent = finalStage ? "Adventure complete · Final discovery" : `Stage ${String(currentStage).padStart(2, "0")} complete · Discovery`;
  recapTitle.textContent = discovery.title;
  recapText.innerHTML = discovery.text;
  recapContinue.hidden = finalStage;
  recapHome.hidden = !finalStage;
  stageRecap.classList.add("open");
  stageRecap.setAttribute("aria-hidden", "false");
  (finalStage ? recapHome : recapContinue).focus({ preventScroll: true });
}

function isColliding(nextX, nextY) {
  const scene = activeScene();
  if (!scene) return false;
  const playerRect = { x: nextX - 13, y: nextY - 50 - jumpOffset, w: 26, h: 50 };
  if (nextX < 32 || nextX > 1968 || nextY < 110 || nextY > (stageView?.clientHeight || 560) - 24) return true;
  return [...scene.querySelectorAll(".game-obstacle")].some((obstacle) => {
    const rect = percentRect(obstacle);
    return playerRect.x < rect.x + rect.w &&
      playerRect.x + playerRect.w > rect.x &&
      playerRect.y < rect.y + rect.h &&
      playerRect.y + playerRect.h > rect.y;
  });
}

function moveTowardTarget(delta) {
  if (!targetPoint) return false;
  const dx = targetPoint.x - playerX;
  const dy = targetPoint.y - playerY;
  const distance = Math.hypot(dx, dy);
  if (distance < 8) {
    const target = targetElement;
    targetPoint = null;
    targetElement = null;
    interact(target || undefined);
    return false;
  }
  const speed = (keys.has("shift") ? 360 : 230) * delta;
  const nextX = playerX + (dx / distance) * speed;
  const nextY = playerY + (dy / distance) * speed;
  if (!isColliding(nextX, playerY)) playerX = nextX;
  if (!isColliding(playerX, nextY)) playerY = nextY;
  if (player) player.classList.toggle("facing-left", dx < 0);
  return true;
}

function gameLoop(now) {
  const delta = Math.min((now - lastFrame) / 1000, 0.035);
  lastFrame = now;
  const paused = Boolean(gameIntro?.classList.contains("open") || stageRecap?.classList.contains("open") || document.querySelector(".info-panel.open"));
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;

  if (jumpRequested && !paused && jumpOffset === 0) {
    jumpVelocity = -520;
    jumpRequested = false;
  }
  if (jumpOffset > 0 || jumpVelocity < 0) {
    jumpVelocity += 1000 * delta;
    jumpOffset = Math.max(0, jumpOffset - jumpVelocity * delta);
    if (jumpOffset === 0) jumpVelocity = 0;
  }

  let moving = false;
  if (!paused && (dx || dy)) {
    targetPoint = null;
    targetElement = null;
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    const sprinting = keys.has("shift");
    const speed = (sprinting ? 360 : 230) * delta;
    const nextX = playerX + dx * speed;
    const nextY = playerY + dy * speed;
    if (!isColliding(nextX, playerY)) playerX = nextX;
    if (!isColliding(playerX, nextY)) playerY = nextY;
    moving = true;
    if (player) player.classList.toggle("facing-left", dx < 0);
  } else if (!paused) {
    moving = moveTowardTarget(delta);
  }

  if (player) {
    player.classList.toggle("walking", moving);
    player.classList.toggle("running", moving && keys.has("shift"));
    player.classList.toggle("jumping", jumpOffset > 0);
    positionPlayer();
  }

  const viewportWidth = stageView?.clientWidth || 900;
  const cameraTarget = Math.max(0, Math.min(2000 - viewportWidth, playerX - viewportWidth * 0.42));
  cameraX += (cameraTarget - cameraX) * Math.min(1, delta * 4.5);
  const scene = activeScene();
  if (scene) {
    scene.style.transform = `translate3d(${-cameraX}px, 0, 0)`;
    scene.querySelectorAll(".far-layer").forEach((layer) => {
      layer.style.transform = `translate3d(${cameraX * 0.74}px, 0, 0)`;
    });
    scene.querySelectorAll(".mid-layer").forEach((layer) => {
      layer.style.transform = `translate3d(${cameraX * 0.34}px, 0, 0)`;
    });
    scene.querySelectorAll(".near-layer").forEach((layer) => {
      layer.style.transform = `translate3d(${cameraX * 0.1}px, 0, 0)`;
    });
    scene.querySelectorAll(".info-panel").forEach((panel) => {
      panel.style.left = `${cameraX}px`;
      panel.style.width = `${viewportWidth}px`;
    });
  }
  positionPlayer();

  const nearest = paused ? null : nearestInteractable();
  if (prompt) {
    if (nearest) {
      if (nearest.classList.contains("game-door") && requiredInfoMet()) {
        prompt.textContent = "Press E to open the door";
      } else if (nearest.classList.contains("game-door")) {
        prompt.textContent = discoveryProgressMessage();
      } else {
        prompt.textContent = "Press E to inspect";
      }
      prompt.classList.add("visible");
    } else {
      prompt.classList.remove("visible");
    }
  }
  requestAnimationFrame(gameLoop);
}

if (stageTabs.length) {
  stageTabs.forEach((tab) => {
    tab.addEventListener("click", () => showStage(Number(tab.dataset.stage)));
  });
  prevStage?.addEventListener("click", () => showStage(currentStage - 1));
  doorContinue?.addEventListener("click", () => {
    const door = stageDoor();
    if (doorContinue.disabled || !door) return;
    targetPoint = percentPoint(door);
    targetElement = door;
  });
  startGame?.addEventListener("click", () => {
    gameIntro.classList.remove("open");
    gameIntro.setAttribute("aria-hidden", "true");
    document.querySelector(".game-frame")?.focus();
  });
  recapContinue?.addEventListener("click", () => {
    recapContinue.blur();
    document.querySelector(".game-frame")?.focus();
    stageRecap.classList.remove("open");
    stageRecap.setAttribute("aria-hidden", "true");
    if (pendingDestination === "complete") {
      pendingDestination = null;
      completedStages.add(5);
      updateProgress();
      return;
    }
    if (typeof pendingDestination === "number") {
      completedStages.add(currentStage);
      highestUnlocked = Math.max(highestUnlocked, pendingDestination);
      showStage(pendingDestination);
      pendingDestination = null;
    }
  });

  document.querySelectorAll(".game-object,.game-door").forEach((element) => {
    element.addEventListener("click", () => {
      const point = percentPoint(element);
      targetPoint = point;
      targetElement = element;
      if (Math.hypot(playerX - point.x, playerY - point.y) < 100) {
        targetPoint = null;
        targetElement = null;
        interact(element);
      }
    });
  });

  document.querySelectorAll(".panel-close").forEach((button) => {
    button.addEventListener("click", () => {
      button.blur();
      const panel = button.closest(".info-panel");
      panel?.classList.remove("open");
      panel?.setAttribute("aria-hidden", "true");
      player?.classList.remove("discovery-open");
      const modal = button.closest(".completion-modal");
      if (modal) {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
      }
    });
  });

  document.querySelectorAll("[data-control]").forEach((button) => {
    const control = button.dataset.control;
    const keyName = { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright" }[control];
    button.addEventListener("pointerdown", (event) => { event.preventDefault(); keys.add(keyName); });
    button.addEventListener("pointerup", () => window.setTimeout(() => keys.delete(keyName), 150));
    button.addEventListener("pointerleave", () => keys.delete(keyName));
    button.addEventListener("pointercancel", () => keys.delete(keyName));
    button.addEventListener("click", () => {
      keys.add(keyName);
      window.setTimeout(() => keys.delete(keyName), 180);
    });
  });
  document.querySelector("#mobileInteract")?.addEventListener("click", () => interact());
  document.querySelector("#mobileJump")?.addEventListener("click", () => { jumpRequested = true; });

  showStage(1);
  requestAnimationFrame(gameLoop);
}

window.addEventListener("resize", () => {
  if (!stageView) return;
  const nextHeight = stageView.clientHeight || 560;
  playerY *= nextHeight / lastViewHeight;
  lastViewHeight = nextHeight;
  positionPlayer();
});

document.querySelectorAll(".project-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".project-card");
    const details = card?.querySelector(".project-details");
    if (!details) return;
    const isOpen = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!isOpen));
    details.hidden = isOpen;
    button.firstChild.textContent = isOpen ? "Explore details " : "Hide details ";
    const symbol = button.querySelector("span");
    if (symbol) symbol.textContent = isOpen ? "＋" : "−";
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeInfoPanels();
  }
  if (!stageTabs.length) return;
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d", " ", "e"].includes(key)) {
    event.preventDefault();
  }
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d", "shift"].includes(key)) {
    if (gameIntro?.classList.contains("open") || stageRecap?.classList.contains("open") || document.querySelector(".info-panel.open")) return;
    keys.add(key);
  }
  if (key === "e" && !gameIntro?.classList.contains("open") && !stageRecap?.classList.contains("open")) interact();
  if (key === " " && !gameIntro?.classList.contains("open") && !stageRecap?.classList.contains("open") && !document.querySelector(".info-panel.open")) jumpRequested = true;
});

document.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});