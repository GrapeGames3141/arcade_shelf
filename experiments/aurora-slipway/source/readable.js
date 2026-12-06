// Readable Aurora Slipway source. compact.html is the canonical packer input.
const canvas = document.querySelector("canvas");
canvas.style = "position:fixed;inset:0;touch-action:none";
const context = canvas.getContext("2d");
const sine = Math.sin;
const cosine = Math.cos;
const faces = "9ff!C_]RY 5279KUSJ def!BZa 234)BIQ 345CUec 457S]dZ f84detl".split(" ");

let shipOrbit = 0;
let heldDirection = 0;
let travel = 0;
let survivalSeconds = 0;
let armed = false;
let crashed = false;
let lastTime = performance.now();

function drawFace(points, color, mirror) {
  context.fillStyle = color;
  context.beginPath();
  for (const point of points) {
    const packed = point.charCodeAt(0) - 33;
    context.lineTo((packed % 8) * 0.02 * mirror, (packed >> 3) * 0.02 - 0.1);
  }
  context.fill();
}

function drawTunnel() {
  let gateSize = 0;
  let gateAngle = 0;
  for (let worldRing = travel | 0; worldRing < (travel | 0) + 30; worldRing++) {
    const depth = 1 + worldRing - travel;
    const radius = 2 / depth;
    const centerX = sine(worldRing / 9) * 0.3 * radius;
    const centerY = cosine(worldRing / 7) * 0.15 * radius;
    for (let side = 7; side >= 0; side--) {
      const angle = worldRing / 6 + side * 0.785;
      const lightness = 30 + cosine(angle) * 25 - 1 / radius + 20 * (worldRing % 5 < 1);
      context.fillStyle = `hsl(${190 + side * 4},70%,${lightness}%)`;
      context.beginPath();
      context.arc(centerX, centerY, radius, angle, angle + 0.785);
      context.lineTo(centerX, centerY);
      context.fill();
    }
    if (!gateSize && worldRing % 12 === 0) {
      gateAngle = worldRing * 0.2;
      gateSize = radius;
    }
  }
  return { gateAngle, gateSize };
}

function drawPylon(gate) {
  context.rotate(gate.gateAngle);
  context.fillStyle = "#fb5";
  context.fillRect(-gate.gateSize / 10, gate.gateSize * 0.57, gate.gateSize / 5, gate.gateSize * 0.55);
}

function drawShip(gateAngle) {
  // The pylon rotation is active. Cancelling it leaves this transform at the ship's orbit.
  context.rotate(shipOrbit - gateAngle);
  context.translate(0, 0.34);
  for (const mirror of [-1, 1]) {
    context.globalAlpha = 0.8 + mirror * 0.2;
    for (const definition of faces) drawFace(definition.slice(3), `#${definition.slice(0, 3)}`, mirror);
  }
}

function resetFlight() {
  shipOrbit = heldDirection = travel = survivalSeconds = crashed = 0;
  armed = true;
}

function frame() {
  const now = performance.now();
  const delta = Math.min(0.12, (now - lastTime) / 1000);
  lastTime = now;
  canvas.height = innerHeight;
  canvas.width = innerWidth;
  const unit = Math.min(innerWidth, innerHeight);
  context.setTransform(unit, 0, 0, unit, innerWidth / 2, innerHeight / 2);
  const gate = drawTunnel();
  drawPylon(gate);
  drawShip(gate.gateAngle);
  const hudScale = unit / 164;
  context.setTransform(hudScale, 0, 0, hudScale, 0, 0);
  const seconds = survivalSeconds | 0;
  context.fillText(armed ? `${seconds}${crashed ? "s TAP" : "s"}` : "HOLD", 6, 12);
  if (!crashed) {
    const travelStep = delta * (3 + 0.75 * survivalSeconds);
    travel += travelStep;
    if (armed) {
      survivalSeconds += delta;
      shipOrbit += heldDirection * delta * 2;
      if (gate.gateSize < 0.6 && 2 / gate.gateSize < 5 + travelStep && cosine(shipOrbit - gate.gateAngle) > 0.98) crashed = true;
    }
  }
}

function steer(event) {
  const direction = event.key ? 38 - event.which : event.x < innerWidth / 2 ? 1 : -1;
  if (direction * direction !== 1 || event.repeat) return;
  if (crashed) resetFlight();
  armed = true;
  heldDirection = direction;
}

canvas.onpointerdown = onkeydown = steer;
onpointerup = onpointercancel = onkeyup = onblur = () => heldDirection = 0;
setInterval(frame, 16);
