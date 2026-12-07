const planets = [
  { name: 'Sun', radius: 695700, octave: 2, color: '#ffc56c', detail: '#ffe9a5', marks: [[3, 2, 4, 2], [1, 5, 2, 2], [7, 5, 4, 1], [5, 8, 5, 2]] },
  { name: 'Mercury', radius: 2439.4, octave: 5, color: '#b3afbf', detail: '#908b9b', marks: [[2, 3, 3, 3], [8, 7, 3, 2]] },
  { name: 'Venus', radius: 6051.8, color: '#edc37e', detail: '#ffe0a8', marks: [[1, 3, 7, 2], [5, 7, 6, 1]] },
  { name: 'Earth', radius: 6371, color: '#5a9de8', detail: '#81dcae', marks: [[2, 2, 4, 3], [4, 5, 2, 3], [8, 7, 3, 2]] },
  { name: 'Mars', radius: 3389.9, octave: 5, color: '#e68169', detail: '#b74f41', marks: [[3, 3, 7, 3], [2, 7, 4, 2]] },
  { name: 'Jupiter', radius: 69911, octave: 3, color: '#dcb595', detail: '#aa674e', marks: [[0, 3, 12, 2], [0, 8, 12, 1], [7, 7, 3, 3]] },
  { name: 'Saturn', radius: 58232, octave: 3, color: '#ddca8d', detail: '#f6e5a8', marks: [[0, 3, 12, 2], [0, 7, 12, 1]] },
  { name: 'Uranus', radius: 25362, color: '#8dddda', detail: '#b6eeeb', marks: [[0, 3, 12, 1], [1, 5, 8, 2]] },
  { name: 'Neptune', radius: 24622, color: '#7f94ed', detail: '#a3b3ff', marks: [[1, 2, 7, 2], [4, 7, 6, 1]] },
];

const earth = planets.find(({ name }) => name === 'Earth');
const referenceFrequency = 261.625565;
const tuning = [
  ['C', 1], ['D', 9 / 8], ['E', 81 / 64], ['F', 4 / 3],
  ['G', 3 / 2], ['A', 27 / 16], ['B', 243 / 128],
];

function pitchForDistance(distance, octave) {
  // Fold the inverse-distance ratio into one octave before choosing its register.
  const inverseDistance = -Math.log2(distance);
  const target = inverseDistance - Math.floor(inverseDistance);
  let closest = tuning[0];
  let nearestInterval = Infinity;

  for (const note of tuning) {
    const difference = Math.abs(target - Math.log2(note[1]));
    const interval = Math.min(difference, 1 - difference);
    if (interval < nearestInterval) {
      nearestInterval = interval;
      closest = note;
    }
  }

  const [name, ratio] = closest;
  return { name: name + octave, frequency: referenceFrequency * ratio * 2 ** (octave - 4) };
}

function updatePlanets(date) {
  const center = Astronomy.HelioVector(Astronomy.Body.Earth, date);
  for (const planet of planets) {
    const position = planet === earth ? center : Astronomy.HelioVector(Astronomy.Body[planet.name], date);
    planet.sunDistance = Math.hypot(position.x, position.y, position.z);
    planet.distance = Math.hypot(position.x - center.x, position.y - center.y, position.z - center.z);
    planet.pitch = planet === earth
      ? { name: 'C4', frequency: referenceFrequency }
      : pitchForDistance(planet.distance, planet.octave ?? 4);
  }
}

const sky = document.querySelector('#sky');
const field = document.querySelector('#stars');
const stars = [];
const planetScroll = document.querySelector('#planet-scroll');
const planetLayer = document.querySelector('#planets');
const tooltip = document.querySelector('#tooltip');
const planetName = document.querySelector('#planet-name');
const distanceFromSun = document.querySelector('#distance-from-sun');
const distanceFromEarth = document.querySelector('#distance-from-earth');
const planetNote = document.querySelector('#planet-note');
const soundButton = document.querySelector('#sound');
const audioError = document.querySelector('#audio-error');
const tuningInfo = document.querySelector('#tuning');
const tuningTitle = document.querySelector('#tuning-title');
const tuningPanel = document.querySelector('#tuning-panel');

const audio = new SphereAudio(planets, updateAudioControls);

let hovered;
let selected;

function drawPlanet(planet) {
  const sprite = document.createElement('canvas');
  const hasRings = planet.name === 'Saturn';
  const inset = hasRings ? 4 : 0;
  sprite.width = sprite.height = 12 + 2 * inset;
  sprite.setAttribute('aria-hidden', 'true');
  const context = sprite.getContext('2d');

  if (hasRings) {
    context.strokeStyle = '#d6ba7e';
    context.lineWidth = 1.4;
    context.beginPath();
    context.ellipse(10, 10, 9.5, 3, -0.4, Math.PI, 2 * Math.PI);
    context.stroke();
  }

  context.save();
  context.translate(inset, inset);
  context.beginPath();
  context.arc(6, 6, 6, 0, 2 * Math.PI);
  context.clip();
  context.fillStyle = planet.color;
  context.fillRect(0, 0, 12, 12);
  context.fillStyle = planet.detail;
  for (const mark of planet.marks) {
    context.fillRect(...mark);
  }
  context.restore();

  if (hasRings) {
    context.beginPath();
    context.ellipse(10, 10, 9.5, 3, -0.4, 0, Math.PI);
    context.stroke();
  }
  return sprite;
}

function addPlanet(planet) {
  const button = document.createElement('button');
  button.className = 'planet';
  button.type = 'button';
  button.setAttribute('aria-label', planet.name);
  button.style.setProperty('--glow', planet.color + 'a6');
  button.style.setProperty('--pulse-duration', 2.7 + planets.indexOf(planet) * 0.15 + 's');
  button.append(drawPlanet(planet));

  button.addEventListener('pointerenter', () => {
    hovered = planet;
    showTooltip();
  });
  button.addEventListener('pointerleave', () => {
    hovered = undefined;
    showTooltip();
  });
  button.addEventListener('focus', showTooltip);
  button.addEventListener('blur', () => queueMicrotask(showTooltip));
  button.addEventListener('click', () => {
    audioError.hidden = true;
    selected = planet;
    showTooltip();
    audio.togglePlanet(planet);
  });

  planet.button = button;
  planetLayer.append(button);
}

function showTooltip() {
  const focused = document.activeElement.matches(':focus-visible')
    ? planets.find((planet) => planet.button === document.activeElement)
    : undefined;
  const planet = hovered ?? focused ?? selected;
  const button = planet?.button.getBoundingClientRect();
  tooltip.hidden = !button || button.right <= 0 || button.left >= sky.clientWidth;
  for (const body of planets) {
    body.button.removeAttribute('aria-describedby');
  }
  if (tooltip.hidden) return;

  planetName.textContent = planet.name;
  distanceFromSun.textContent = planet.sunDistance.toFixed(3) + ' AU from Sun';
  distanceFromEarth.textContent = planet.distance.toFixed(3) + ' AU from Earth';
  planetNote.textContent = planet.pitch.name + ' · ' + planet.pitch.frequency.toFixed(1) + ' Hz';
  tooltip.style.setProperty('--planet-color', planet.color);
  planet.button.setAttribute('aria-describedby', 'tooltip');

  const width = tooltip.offsetWidth;
  const height = tooltip.offsetHeight;
  const left = Math.max(12, Math.min(sky.clientWidth - width - 12, button.left + (button.width - width) / 2));
  const top = button.top - height - 8;
  tooltip.style.left = left + 'px';
  tooltip.style.top = (top > 66 ? top : button.bottom + 8) + 'px';
}

function drawSky(width, height) {
  const pixelRatio = Math.min(devicePixelRatio, 2);
  field.width = Math.round(width * pixelRatio);
  field.height = Math.round(height * pixelRatio);
  const context = field.getContext('2d');
  context.scale(pixelRatio, pixelRatio);

  const starCount = Math.round((width * height) ** 0.5 / 5);
  while (stars.length < starCount) {
    stars.push({ x: Math.random(), y: Math.random(), bright: Math.random() < 1 / 17 });
  }
  for (let index = 0; index < starCount; index++) {
    const { x, y, bright } = stars[index];
    const size = bright ? 2 : 1;
    context.fillStyle = bright ? '#a0a4b883' : '#7b81943c';
    context.fillRect(Math.floor(x * width), Math.floor(y * height), size, size);
  }
}

function placePlanets() {
  const { clientWidth: width, clientHeight: height } = sky;
  const shortestRadius = Math.log(2439.4);
  const sizeRange = Math.log(69911) - shortestRadius;
  const compact = Math.min(1, width / 650);
  const bodies = planets.map((planet) => {
    const relativeRadius = (Math.log(planet.radius) - shortestRadius) / sizeRange;
    const coreSize = 10 + (24 + 23 * compact) * relativeRadius;
    const spriteSize = planet.name === 'Saturn' ? coreSize * 20 / 12 : coreSize;
    return { planet, spriteSize, hitWidth: Math.max(44, spriteSize) };
  }).sort((left, right) => left.planet.sunDistance - right.planet.sunDistance);

  const padding = Math.max(36, Math.min(width * 0.055, 80));
  const minimumGap = 14;
  const occupied = bodies.reduce((sum, body) => sum + body.hitWidth, 0) + minimumGap * (bodies.length - 1);
  const farthest = bodies.at(-1).planet.sunDistance;
  // Reserve room for the buttons, then distribute the remaining space by AU.
  const pixelsPerAu = Math.max(0, planetLayer.clientWidth - 2 * padding - occupied) / farthest;
  let left = padding;
  let previousDistance = 0;

  for (const { planet, spriteSize, hitWidth } of bodies) {
    left += (planet.sunDistance - previousDistance) * pixelsPerAu;
    planet.button.style.setProperty('--sprite-size', spriteSize + 'px');
    planet.button.style.left = left + hitWidth / 2 + 'px';
    planet.button.style.top = height / 2 + 'px';
    left += hitWidth + minimumGap;
    previousDistance = planet.sunDistance;
  }

  drawSky(width, height);
  showTooltip();
}

function showAudioError() {
  audioError.textContent = 'Audio could not start. Press Play to try again.';
  audioError.hidden = false;
}

function updateAudioControls() {
  const soundAction = audio.isEnabled ? 'Pause sound' : 'Play sound';
  soundButton.dataset.playing = String(audio.isEnabled);
  soundButton.setAttribute('aria-label', soundAction);
  soundButton.title = soundAction;
  for (const planet of planets) {
    planet.button.setAttribute('aria-pressed', String(audio.isPlanetEnabled(planet)));
  }
}

function showTuning(open) {
  tuningPanel.hidden = !open;
  tuningTitle.setAttribute('aria-expanded', String(open));
}

tuningInfo.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse') showTuning(true);
});

tuningInfo.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse' && !tuningInfo.querySelector(':focus-visible')) {
    showTuning(false);
  }
});

tuningTitle.addEventListener('focus', () => {
  if (tuningTitle.matches(':focus-visible')) showTuning(true);
});

tuningTitle.addEventListener('click', (event) => {
  showTuning(event.pointerType === 'mouse' || tuningPanel.hidden);
});

tuningInfo.addEventListener('focusout', (event) => {
  if (!tuningInfo.contains(event.relatedTarget) && !tuningInfo.matches(':hover')) {
    showTuning(false);
  }
});

document.addEventListener('click', (event) => {
  if (!tuningPanel.hidden && !tuningInfo.contains(event.target)) showTuning(false);
});

soundButton.addEventListener('click', () => {
  audioError.hidden = true;
  audio.toggleAll();
  audio.resume().catch(showAudioError);
});

sky.addEventListener('click', (event) => {
  if (!event.target.closest('.planet')) {
    selected = undefined;
    showTooltip();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!tuningPanel.hidden) {
      if (tuningPanel.contains(document.activeElement)) tuningTitle.focus();
      showTuning(false);
    }
    hovered = selected = undefined;
    if (document.activeElement.matches('.planet')) document.activeElement.blur();
    showTooltip();
  }
});

updatePlanets(new Date());
for (const planet of planets) addPlanet(planet);
updateAudioControls();
placePlanets();
new ResizeObserver(placePlanets).observe(sky);
planetScroll.addEventListener('scroll', showTooltip, { passive: true });

setInterval(() => {
  updatePlanets(new Date());
  audio.updatePitches();
  placePlanets();
}, 60_000);

// Browsers can suspend sound until the visitor interacts with the page.
function resumeAudio(event) {
  if (!soundButton.contains(event.target)) {
    audio.resume().catch(showAudioError);
  }
}
document.addEventListener('click', resumeAudio);
document.addEventListener('keydown', resumeAudio);
audio.resume().catch(showAudioError);
