const speedInput = document.getElementById("speed");
const massInput = document.getElementById("mass");
const decelInput = document.getElementById("decel");

const speedKmhEl = document.getElementById("speedKmh");
const speedMsEl = document.getElementById("speedMs");
const massKgEl = document.getElementById("massKg");
const decelValueEl = document.getElementById("decelValue");

const redLight = document.getElementById("redLight");
const amberLight = document.getElementById("amberLight");
const greenLight = document.getElementById("greenLight");
const lightHint = document.getElementById("lightHint");

const liveSpeedEl = document.getElementById("liveSpeed");
const distanceToLineEl = document.getElementById("distanceToLine");
const statusMessage = document.getElementById("statusMessage");

const startBtn = document.getElementById("startBtn");
const brakeBtn = document.getElementById("brakeBtn");
const resetBtn = document.getElementById("resetBtn");

const track = document.getElementById("track");
const car = document.getElementById("car");
const goodLine = document.getElementById("goodLine");
const stopLine = document.getElementById("stopLine");
const zoneEndLine = document.getElementById("zoneEndLine");
const ruler = document.getElementById("ruler");

const targetReactionEl = document.getElementById("targetReaction");
const yourReactionEl = document.getElementById("yourReaction");
const stoppingPositionEl = document.getElementById("stoppingPosition");
const accuracyEl = document.getElementById("accuracy");
const resultTagEl = document.getElementById("resultTag");
const kineticEnergyEl = document.getElementById("kineticEnergy");
const brakingForceEl = document.getElementById("brakingForce");
const minDistanceEl = document.getElementById("minDistance");
const workDoneEl = document.getElementById("workDone");
const stopErrorEl = document.getElementById("stopError");
const showExplainBtn = document.getElementById("showExplainBtn");
const toggleAnalysisBtn = document.getElementById("toggleAnalysisBtn");
const analysisCard = document.querySelector(".analysis-card");
const explainModal = document.getElementById("explainModal");
const closeExplainBtn = document.getElementById("closeExplainBtn");
const showLegendBtn = document.getElementById("showLegendBtn");
const showHowToPlayBtn = document.getElementById("showHowToPlayBtn");
const explainBody = document.getElementById("explainBody");

const LINE_POSITION_M = 175; // Stop line position
const GOOD_ZONE_END_M = 195; // Good zone ends near track edge
const TRACK_TOTAL_M = 220;
const GOOD_ZONE_START_M = 155; // Good zone on right side: 155m-195m
const START_POSITION_M = 0;
const RED_LIGHT_POSITION_M = 140; // Red appears at 140m
const SIMULATION_FPS = 60;
const PIXEL_MARGIN = 8;

let state = {};
let frameTimer = null;
let amberTimer = null;
let greenTimer = null;
const BRAKE_ICON = '<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';

function kmhToMs(kmh) {
  return kmh / 3.6;
}

function setStatus(message, tone = "neutral") {
  statusMessage.textContent = message;
  statusMessage.classList.remove("good", "bad");
  if (tone === "good") statusMessage.classList.add("good");
  if (tone === "bad") statusMessage.classList.add("bad");
}

function setLight(active) {
  redLight.classList.toggle("active", active === "red");
  amberLight.classList.toggle("active", active === "amber");
  greenLight.classList.toggle("active", active === "green");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function updateInputsDisplay() {
  const speedKmh = Number(speedInput.value);
  const speedMs = kmhToMs(speedKmh);
  speedKmhEl.textContent = speedKmh.toFixed(0);
  speedMsEl.textContent = speedMs.toFixed(1);
  massKgEl.textContent = Number(massInput.value).toFixed(0);
  decelValueEl.textContent = Number(decelInput.value).toFixed(1);
}

function clearAnalysis() {
  const outputEls = [
    targetReactionEl,
    yourReactionEl,
    stoppingPositionEl,
    accuracyEl,
    resultTagEl,
    kineticEnergyEl,
    brakingForceEl,
    minDistanceEl,
    workDoneEl,
    stopErrorEl
  ];

  outputEls.forEach((el) => {
    el.textContent = "--";
    el.classList.remove("good", "bad", "warn");
  });
}

function setRuler() {
  ruler.innerHTML = "";
  for (let i = 0; i <= TRACK_TOTAL_M; i += 20) {
    const span = document.createElement("span");
    span.textContent = `${i}m`;
    if (i === LINE_POSITION_M) {
      span.style.color = "#dbe7ff";
      span.style.fontWeight = "700";
    }
    ruler.appendChild(span);
  }
}

function resetCarVisual() {
  const trackWidth = track.clientWidth;
  const ratio = START_POSITION_M / TRACK_TOTAL_M;
  const x = PIXEL_MARGIN + ratio * (trackWidth - PIXEL_MARGIN * 2);
  car.style.left = `${x}px`;

  const goodRatio = GOOD_ZONE_START_M / TRACK_TOTAL_M;
  const goodX = PIXEL_MARGIN + goodRatio * (trackWidth - PIXEL_MARGIN * 2);
  goodLine.style.left = `${goodX}px`;

  const lineRatio = LINE_POSITION_M / TRACK_TOTAL_M;
  const lineX = PIXEL_MARGIN + lineRatio * (trackWidth - PIXEL_MARGIN * 2);
  stopLine.style.left = `${lineX}px`;

  const zoneEndRatio = GOOD_ZONE_END_M / TRACK_TOTAL_M;
  const zoneEndX = PIXEL_MARGIN + zoneEndRatio * (trackWidth - PIXEL_MARGIN * 2);
  zoneEndLine.style.left = `${zoneEndX}px`;
}

function updateCarVisual(positionM) {
  const trackWidth = track.clientWidth;
  const normalized = clamp(positionM / TRACK_TOTAL_M, 0, 1);
  const x = PIXEL_MARGIN + normalized * (trackWidth - PIXEL_MARGIN * 2);
  car.style.left = `${x}px`;
}

function updateLiveMetrics() {
  liveSpeedEl.textContent = state.velocityMs <= 0 ? "0.0" : (state.velocityMs * 3.6).toFixed(1);
  distanceToLineEl.textContent = Math.max(0, LINE_POSITION_M - state.positionM).toFixed(1);
}

function updateLightHint(text) {
  lightHint.textContent = text;
}

function renderBrakeButton() {
  brakeBtn.innerHTML = `${BRAKE_ICON}Brake`;
}

function fillPhysicsMetrics({ speedMs, massKg, decelMs2, brakingDistanceM, stopErrorM, accuracy, resultText, targetReaction, yourReaction }) {
  const kinetic = 0.5 * massKg * speedMs * speedMs;
  const force = massKg * decelMs2;
  const work = force * brakingDistanceM;

  targetReactionEl.textContent = targetReaction;
  yourReactionEl.textContent = yourReaction;
  if (state.inGoodZone) {
    stoppingPositionEl.textContent = `${Math.abs(stopErrorM).toFixed(2)} m before line (inside good zone)`;
  } else {
    stoppingPositionEl.textContent = `${Math.abs(stopErrorM).toFixed(2)} m ${stopErrorM < 0 ? "before line" : "after line"}`;
  }
  accuracyEl.textContent = `${accuracy.toFixed(1)}%`;
  resultTagEl.textContent = resultText;
  kineticEnergyEl.textContent = `${(kinetic / 1000).toFixed(1)} kJ`;
  brakingForceEl.textContent = `${(force / 1000).toFixed(1)} kN`;
  minDistanceEl.textContent = `${brakingDistanceM.toFixed(2)} m`;
  workDoneEl.textContent = `${(work / 1000).toFixed(1)} kJ`;
  stopErrorEl.textContent = `${stopErrorM >= 0 ? "+" : "-"}${Math.abs(stopErrorM).toFixed(2)} m`;

  resultTagEl.classList.remove("good", "bad", "warn");
  yourReactionEl.classList.remove("good", "bad", "warn");
  stopErrorEl.classList.remove("good", "bad", "warn");
  accuracyEl.classList.remove("good", "bad", "warn");

  if (state.stoppedBeforeRed) {
    resultTagEl.classList.add("bad");
    yourReactionEl.classList.add("bad");
    accuracyEl.classList.add("bad");
  } else if (state.didPerfectStop) {
    resultTagEl.classList.add("good");
    stopErrorEl.classList.add("good");
    accuracyEl.classList.add("good");
  } else {
    resultTagEl.classList.add("warn");
    stopErrorEl.classList.add("warn");
    accuracyEl.classList.add("warn");
  }
}

function initializeState() {
  const speedKmh = Number(speedInput.value);
  const speedMs = kmhToMs(speedKmh);
  const decelMs2 = Number(decelInput.value);

  state = {
    speedKmh,
    speedMs,
    massKg: Number(massInput.value),
    decelMs2,
    velocityMs: 0,
    positionM: START_POSITION_M,
    startedAt: 0,
    greenAt: 0,
    amberAt: 0,
    redAt: 0,
    brakeAt: 0,
    stoppedAt: 0,
    lastTs: 0,
    isRunning: false,
    isBraking: false,
    lightIsGreen: true,
    isEarlyBrake: false,
    didPerfectStop: false,
    stoppedBeforeRed: false,
    phase: "idle",
    lastResult: null
  };
}

function stopTimers() {
  if (frameTimer) {
    cancelAnimationFrame(frameTimer);
    frameTimer = null;
  }
  if (greenTimer) {
    clearTimeout(greenTimer);
    greenTimer = null;
  }
  if (amberTimer) {
    clearTimeout(amberTimer);
    amberTimer = null;
  }
}

function endSimulation() {
  state.isRunning = false;
  startBtn.disabled = false;
  brakeBtn.disabled = true;
}

function calculateAndDisplayResult() {
  // Mass affects braking distance: heavier cars need more distance
  const massFactor = state.massKg / 1500;
  const effectiveDecel = state.decelMs2 / massFactor;
  const brakingDistanceM = state.speedMs * state.speedMs / (2 * effectiveDecel);
  const stopErrorM = state.positionM - LINE_POSITION_M;
  const errorAbs = Math.abs(stopErrorM);
  const inGoodZone = state.positionM >= GOOD_ZONE_START_M && state.positionM <= GOOD_ZONE_END_M;
  const crossedGoodZone = state.positionM > GOOD_ZONE_END_M;
  const tooEarlyPosition = state.positionM < GOOD_ZONE_START_M;

  state.inGoodZone = inGoodZone;
  state.crossedStopLine = crossedGoodZone;
  state.tooEarlyPosition = tooEarlyPosition;

  const zoneSpan = GOOD_ZONE_END_M - GOOD_ZONE_START_M;
  const zoneMiss = inGoodZone ? 0 : (crossedGoodZone ? state.positionM - GOOD_ZONE_END_M : GOOD_ZONE_START_M - state.positionM);
  const accuracy = clamp(100 - (zoneMiss / Math.max(zoneSpan, 1)) * 100, 0, 100);
  const posAtRed = state.redPositionM ?? LINE_POSITION_M;
  // Ideal brake position considers when you'd stop exactly at 175m (middle of zone)
  const idealBrakePosition = Math.max(0, 175 - brakingDistanceM);
  const targetReactionSec = (idealBrakePosition - posAtRed) / state.speedMs;
  const targetReaction = targetReactionSec >= 0
    ? `${targetReactionSec.toFixed(3)} s after red`
    : `${Math.abs(targetReactionSec).toFixed(3)} s before red`;

  let yourReaction = "--";
  if (state.brakeAt && state.redAt) {
    const reactionDelta = (state.brakeAt - state.redAt) / 1000;
    yourReaction = reactionDelta >= 0
      ? `${reactionDelta.toFixed(3)} s after red`
      : `${Math.abs(reactionDelta).toFixed(3)} s before red`;
  }

  // Must brake at or after red light, and stop in good zone
  const brakedBeforeRed = Boolean(state.redAt && state.brakeAt && state.brakeAt < state.redAt);
  state.stoppedBeforeRed = Boolean(state.redAt && state.stoppedAt && state.stoppedAt < state.redAt);
  state.didPerfectStop = !brakedBeforeRed && !crossedGoodZone && inGoodZone;

  const resultText = brakedBeforeRed
    ? "Fail - Braked before red signal"
    : crossedGoodZone
      ? "Fail - Overshot the good zone"
      : state.didPerfectStop
        ? "Good job - Stopped inside good zone"
        : "Fail - Too early, before good zone";

  fillPhysicsMetrics({
    speedMs: state.speedMs,
    massKg: state.massKg,
    decelMs2: state.decelMs2,
    brakingDistanceM,
    stopErrorM,
    accuracy,
    resultText,
    targetReaction,
    yourReaction
  });

  if (brakedBeforeRed) {
    setStatus("Fail! You braked BEFORE red!", "bad");
  } else if (crossedGoodZone) {
    setStatus(`Fail! Overshot by ${(state.positionM - GOOD_ZONE_END_M).toFixed(2)}m!`, "bad");
  } else if (state.didPerfectStop) {
    setStatus(`Perfect! ${GOOD_ZONE_START_M.toFixed(0)}m-${GOOD_ZONE_END_M.toFixed(0)}m!`, "good");
  } else {
    setStatus(`Fail! ${Math.abs(state.positionM - GOOD_ZONE_START_M).toFixed(2)}m too early!`, "bad");
  }

  updateExplanationModal({
    brakingDistanceM,
    stopErrorM,
    accuracy,
    targetReactionSec: targetReactionSec <= 0 ? 0 : targetReactionSec
  });
  state.lastResult = {
    brakingDistanceM,
    stopErrorM,
    accuracy,
    targetReactionSec: targetReactionSec <= 0 ? 0 : targetReactionSec
  };
}

function tick(timestamp) {
  if (!state.isRunning) return;

  if (!state.lastTs) state.lastTs = timestamp;
  const dt = (timestamp - state.lastTs) / 1000;
  state.lastTs = timestamp;

  // Mass affects the car's effective max speed
  // Heavy cars (3000kg) move slower, light cars (700kg) move faster
  // At 1500kg = 100% of target speed, 700kg = 130% speed, 3000kg = 60% speed
  const massSpeedFactor = 1500 / Math.max(700, state.massKg);
  const effectiveMaxSpeed = state.speedMs * Math.min(massSpeedFactor, 1.3); // Cap at 130%

  // Acceleration also affected by mass (heavier = slower to accelerate)
  const massAccelFactor = 1500 / state.massKg;
  const accelerationMs2 = 4.0 * massAccelFactor; // Lighter cars accelerate faster

  if (!state.isBraking) {
    // Accelerate towards effective max speed
    if (state.velocityMs < effectiveMaxSpeed) {
      const newVelocity = Math.min(effectiveMaxSpeed, state.velocityMs + accelerationMs2 * dt);
      const avgVelocity = (state.velocityMs + newVelocity) / 2;
      state.positionM += avgVelocity * dt;
      state.velocityMs = newVelocity;
    } else {
      // Maintain speed (or cap at effective max if somehow exceeded)
      state.velocityMs = Math.min(state.velocityMs, effectiveMaxSpeed);
      state.positionM += state.velocityMs * dt;
    }
  } else {
    // Braking: effective deceleration reduced by mass factor (heavier needs more distance)
    const massBrakeFactor = state.massKg / 1500;
    const effectiveDecel = state.decelMs2 / massBrakeFactor;
    const nextVelocity = Math.max(0, state.velocityMs - effectiveDecel * dt);
    const avgVelocity = (state.velocityMs + nextVelocity) / 2;
    state.positionM += avgVelocity * dt;
    state.velocityMs = nextVelocity;
  }

  updateCarVisual(state.positionM);
  updateLiveMetrics();

  if (state.isBraking && state.velocityMs <= 0.01) {
    state.velocityMs = 0;
    state.stoppedAt = performance.now();
    updateLiveMetrics();
    endSimulation();
    calculateAndDisplayResult();
    return;
  }

  if (state.positionM >= TRACK_TOTAL_M + 10 && !state.isBraking) {
    endSimulation();
    setStatus("You passed the stop line without braking. Reset and try again.", "bad");
    return;
  }

  frameTimer = requestAnimationFrame(tick);
}

function startSimulation() {
  stopTimers();
  initializeState();
  clearAnalysis();
  state.isRunning = true;
  state.startedAt = performance.now();
  state.lastTs = 0;
  state.velocityMs = state.speedMs;
  state.positionM = START_POSITION_M;
  state.phase = "green";
  state.lightIsGreen = true;

  startBtn.disabled = true;
  brakeBtn.disabled = false;
  renderBrakeButton();
  setLight("green");
  state.greenAt = performance.now();
  state.greenPositionM = state.positionM;
  updateCarVisual(state.positionM);
  updateLiveMetrics();
  setStatus("Watch the lights...");
  updateLightHint("Green -> Yellow -> RED. Wait for RED, then brake!");

  // Fixed 1.75s intervals: Green 1.75s -> Yellow 1.75s -> Red
  amberTimer = setTimeout(() => {
    state.phase = "amber";
    state.amberAt = performance.now();
    setLight("amber");
    updateLightHint("Yellow -> RED coming soon...");
    setStatus("Yellow! Get ready...");
  }, 1750);

  greenTimer = setTimeout(() => {
    state.phase = "red";
    state.lightIsGreen = false;
    state.redAt = performance.now();
    setLight("red");
    updateLightHint("RED! BRAKE NOW!");
    setStatus("RED LIGHT! BRAKE NOW!");
  }, 3500);

  frameTimer = requestAnimationFrame(tick);
}

function brakeNow() {
  if (!state.isRunning || state.isBraking) return;
  state.brakeAt = performance.now();
  state.isBraking = true;
  if (state.phase === "green") {
    updateLightHint("Too early! Wait for RED!");
    setStatus("Fail! Braked before RED!", "bad");
  } else if (state.phase === "amber") {
    updateLightHint("Braking on Yellow! Too early!");
    setStatus("Fail! Wait for RED!", "bad");
  } else {
    updateLightHint("Braking! Hold to stop in zone!");
    setStatus("Braking! Hold to stop in zone!");
  }
}

function resetSimulation() {
  stopTimers();
  initializeState();
  clearAnalysis();
  setLight("green");
  updateLightHint("Green -> Yellow -> RED. Wait for RED, then brake to stop in zone!");
  updateCarVisual(START_POSITION_M);
  state.velocityMs = 0;
  state.positionM = START_POSITION_M;
  updateLiveMetrics();
  startBtn.disabled = false;
  brakeBtn.disabled = true;
  setStatus("Set speed/mass/brake, then Start. Wait for RED, brake to stop in 155m-195m zone!");
  state.lastResult = null;
}

function updateExplanationModal(result = null) {
  const speedKmh = Number(speedInput.value);
  const speedMs = kmhToMs(speedKmh);
  const massKg = Number(massInput.value);
  const decelMs2 = Number(decelInput.value);
  const hasRunResult = Boolean(result);

  // Calculate physics with mass factor (heavier = longer braking distance)
  const massFactor = massKg / 1500;
  const effectiveDecel = decelMs2 / massFactor;
  const brakingDistanceM = speedMs * speedMs / (2 * effectiveDecel);

  const kineticKj = 0.5 * massKg * speedMs * speedMs / 1000;
  const forceKn = massKg * decelMs2 / 1000;
  const stopErrorM = hasRunResult ? result.stopErrorM : null;
  const accuracy = hasRunResult ? result.accuracy : null;
  const targetReactionSec = hasRunResult ? result.targetReactionSec : null;

  explainBody.innerHTML = `
    <h4>Your Current Settings</h4>
    <p>Speed: <strong>${speedKmh.toFixed(0)} km/h</strong> (${speedMs.toFixed(2)} m/s) | Mass: <strong>${massKg.toFixed(0)} kg</strong> | Braking: <strong>${decelMs2.toFixed(1)} m/s²</strong></p>

    <h4>1) Kinetic Energy (The Energy of Motion)</h4>
    <p><strong>What it means:</strong> How much energy your car has while moving. Heavier and faster cars have MORE energy.</p>
    <div class="formula">KE = 1/2 × mass × speed²</div>
    <p>Your car: 1/2 × ${massKg.toFixed(0)} kg × (${speedMs.toFixed(2)} m/s)² = <strong>${kineticKj.toFixed(2)} kJ (kilojoules)</strong></p>

    <h4>2) Braking Force (How Hard Your Brakes Push)</h4>
    <p><strong>What it means:</strong> The force your brakes apply to stop the car. More mass = needs more force to stop.</p>
    <div class="formula">Force = mass × braking power</div>
    <p>Your car: ${massKg.toFixed(0)} kg × ${decelMs2.toFixed(2)} m/s² = <strong>${forceKn.toFixed(2)} kN (kilonewtons)</strong></p>

    <h4>3) Braking Distance (How Far You Need to Stop)</h4>
    <p><strong>What it means:</strong> The distance from when you hit the brake until you fully stop.</p>
    <p><strong>IMPORTANT:</strong> Heavier cars need <em>longer</em> braking distance even at same speed!</p>
    <div class="formula">Distance = speed² / (2 × effective braking)</div>
    <p>Your car: (${speedMs.toFixed(2)})² / (2 × ${effectiveDecel.toFixed(2)}) = <strong>${brakingDistanceM.toFixed(2)} meters</strong></p>

    <h4>4) Work Done by Brakes (Energy Dissipated)</h4>
    <p><strong>What it means:</strong> The total energy your brakes must absorb/convert to stop the car.</p>
    <div class="formula">Work = Force × Distance</div>
    <p>Your car: ${(forceKn * 1000).toFixed(0)} N × ${brakingDistanceM.toFixed(2)} m = <strong>${(forceKn * brakingDistanceM).toFixed(2)} kJ</strong></p>
    <p><em>This equals your car's kinetic energy - energy is conserved!</em></p>

    <h4>5) Timing & Accuracy</h4>
    <p><strong>Your Goal:</strong> Stop between <strong>155m and 195m</strong> (the Good Zone)</p>
    <p>${
      hasRunResult
        ? `Target brake time: <strong>${targetReactionSec.toFixed(3)} seconds</strong> after seeing RED`
        : `Run a simulation to see your timing score!`
    }</p>
    <p>${
      hasRunResult
        ? `You stopped with <strong>${stopErrorM >= 0 ? "+" : "-"}${Math.abs(stopErrorM).toFixed(2)} m</strong> error | Accuracy: <strong>${accuracy.toFixed(1)}%</strong>`
        : `Start a simulation to see your results!`
    }</p>
  `;
}

function openExplainModal() {
  updateExplanationModal(state.lastResult);
  explainModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function showLegendOnly() {
  explainBody.innerHTML = `
    <h4>Legend - What All Symbols Mean</h4>
    <div class="legend-box">
      <p><strong>KE</strong> = Kinetic Energy (energy of motion, in kJ kilojoules)</p>
      <p><strong>m</strong> = Mass (how heavy the car is, in kg kilograms)</p>
      <p><strong>v</strong> = Velocity / Speed (how fast the car moves, in m/s meters per second)</p>
      <p><strong>a</strong> = Acceleration / Deceleration (how fast speed changes, in m/s²)</p>
      <p><strong>F</strong> = Force (push/pull strength, in N newtons or kN kilonewtons)</p>
      <p><strong>d</strong> = Distance (how far the car travels, in m meters)</p>
      <p><strong>W</strong> = Work (energy transferred, in kJ kilojoules)</p>
      <p><strong>km/h</strong> = Kilometers per hour (common speed unit)</p>
      <p><strong>m/s</strong> = Meters per second (physics speed unit)</p>
      <p><strong>kg</strong> = Kilograms (mass/weight unit)</p>
      <p><strong>kJ</strong> = Kilojoules (energy unit, 1 kJ = 1000 joules)</p>
      <p><strong>kN</strong> = Kilonewtons (force unit, 1 kN = 1000 newtons)</p>
    </div>
    <h4>Game Terms</h4>
    <div class="legend-box">
      <p><strong>Good Zone</strong> = 155m to 195m - the target area to stop</p>
      <p><strong>Braking Distance</strong> = Distance needed to fully stop after hitting brake</p>
      <p><strong>Reaction Time</strong> = Time between seeing RED and hitting BRAKE</p>
      <p><strong>Overshot</strong> = Stopped past the Good Zone</p>
      <p><strong>Too Early</strong> = Stopped before the Good Zone</p>
    </div>
  `;
  document.getElementById("modalTitle").textContent = "Legend";
  explainModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function showHowToPlay() {
  explainBody.innerHTML = `
    <h4>How to Play</h4>
    <div class="legend-box">
      <p><strong>1.</strong> Set your car's <strong>Speed</strong>, <strong>Mass</strong>, and <strong>Braking Power</strong></p>
      <p><strong>2.</strong> Click <strong>Start Simulation</strong> - lights go: Green &rarr; Yellow &rarr; Red</p>
      <p><strong>3.</strong> When you see <strong>RED</strong>, click <strong>BRAKE</strong> immediately!</p>
      <p><strong>4.</strong> Time your brake so you stop in the <strong>Good Zone (155m-195m)</strong></p>
      <p><em>Heavier cars need more time to stop! Lighter cars stop faster!</em></p>
    </div>
    <h4>Tips</h4>
    <div class="legend-box">
      <p><strong>Light Cars (700-1200kg):</strong> Accelerate fast, brake quickly. Good for quick stops.</p>
      <p><strong>Heavy Cars (2000-3000kg):</strong> Accelerate slow, need longer braking distance. Start braking earlier!</p>
      <p><strong>Speed vs Braking:</strong> Higher speed = much longer braking distance. At 100 km/h, you need about 2x the distance of 50 km/h!</p>
      <p><strong>The Challenge:</strong> Find the perfect combination of speed, mass, and brake timing to stop in the zone!</p>
    </div>
    <p style="margin-top: 16px;"><button id="closeHowToPlayBtn" class="explain-btn" type="button">Got it!</button></p>
  `;
  document.getElementById("modalTitle").textContent = "How to Play";
  explainModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
  document.getElementById("closeHowToPlayBtn").addEventListener("click", () => {
    closeModal();
    document.getElementById("modalTitle").textContent = "How It Works";
  });
}

function closeModal() {
  explainModal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function syncAnalysisVisibility() {
  if (analysisCard.classList.contains("collapsed")) {
    toggleAnalysisBtn.textContent = "Show Analysis";
  } else {
    toggleAnalysisBtn.textContent = "Hide Analysis";
  }
}

function handleResize() {
  updateCarVisual(state.positionM ?? START_POSITION_M);
  const trackWidth = track.clientWidth;
  const goodX = PIXEL_MARGIN + (GOOD_ZONE_START_M / TRACK_TOTAL_M) * (trackWidth - PIXEL_MARGIN * 2);
  goodLine.style.left = `${goodX}px`;
  const lineX = PIXEL_MARGIN + (LINE_POSITION_M / TRACK_TOTAL_M) * (trackWidth - PIXEL_MARGIN * 2);
  stopLine.style.left = `${lineX}px`;
  const zoneEndX = PIXEL_MARGIN + (GOOD_ZONE_END_M / TRACK_TOTAL_M) * (trackWidth - PIXEL_MARGIN * 2);
  zoneEndLine.style.left = `${zoneEndX}px`;
}

function bindEvents() {
  [speedInput, massInput, decelInput].forEach((input) => {
    input.addEventListener("input", () => {
      updateInputsDisplay();
      if (!state.isRunning) {
        initializeState();
        updateLiveMetrics();
      }
    });
  });

  startBtn.addEventListener("click", startSimulation);
  brakeBtn.addEventListener("click", brakeNow);
  resetBtn.addEventListener("click", resetSimulation);
  toggleAnalysisBtn.addEventListener("click", () => {
    analysisCard.classList.toggle("collapsed");
    syncAnalysisVisibility();
  });
  showExplainBtn.addEventListener("click", openExplainModal);
  closeExplainBtn.addEventListener("click", closeModal);
  showLegendBtn.addEventListener("click", showLegendOnly);
  showHowToPlayBtn.addEventListener("click", showHowToPlay);
  explainModal.addEventListener("click", (event) => {
    if (event.target === explainModal) closeModal();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !explainModal.classList.contains("hidden")) {
      closeModal();
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      if (state.isRunning && !state.isBraking) brakeNow();
    }
  });

  window.addEventListener("resize", handleResize);
}

function init() {
  setRuler();
  updateInputsDisplay();
  initializeState();
  resetCarVisual();
  resetSimulation();
  if (window.innerWidth <= 760) {
    analysisCard.classList.add("collapsed");
  }
  syncAnalysisVisibility();
  updateExplanationModal();
  renderBrakeButton();
  bindEvents();
}

init();
