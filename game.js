import * as THREE from 'three';

const container = document.getElementById('scene-container');
const startOverlay = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const startBtn = document.getElementById('start-btn');
const retryBtn = document.getElementById('retry-btn');
const soundBtn = document.getElementById('sound-btn');
const restartTopBtn = document.getElementById('restart-top-btn');
const objectiveBanner = document.getElementById('objective-banner');
const toastEl = document.getElementById('toast');

const deliveredEl = document.getElementById('delivered-count');
const nightEl = document.getElementById('night-count');
const timerEl = document.getElementById('timer-text');
const scoreEl = document.getElementById('score-text');
const comboEl = document.getElementById('combo-text');
const dashFillEl = document.getElementById('dash-fill');
const finalNightEl = document.getElementById('final-night');
const finalScoreEl = document.getElementById('final-score');
const bestScoreEl = document.getElementById('best-score');

const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

// Web Audio SFX
let audioCtx = null;
let soundEnabled = true;

function playTone(freq, duration, type = 'sine', volume = 0.08, slideTo = null) {
    if (!soundEnabled) return;
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
}

function playThrowSfx() { playTone(360, 0.14, 'triangle', 0.08, 720); }
function playDeliverSfx(comboValue) {
    const base = 520 + Math.min(comboValue, 8) * 55;
    playTone(base, 0.14, 'sine', 0.09, base * 1.25);
    setTimeout(() => playTone(base * 1.5, 0.2, 'triangle', 0.07), 80);
}
function playDashSfx() { playTone(220, 0.18, 'sawtooth', 0.05, 95); }
function playNightClearSfx() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
        setTimeout(() => playTone(n, 0.22, 'triangle', 0.08), idx * 90);
    });
}

// Scene & Atmosphere
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06101e);
scene.fog = new THREE.FogExp2(0x09172b, 0.013);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 280);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
container.appendChild(renderer.domElement);

// Lighting
const hemiLight = new THREE.HemisphereLight(0x90e0ef, 0x16243b, 0.9);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xcaf0f8, 1.4);
moonLight.position.set(48, 72, 36);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.near = 10;
moonLight.shadow.camera.far = 200;
const shadowBound = 78;
moonLight.shadow.camera.left = -shadowBound;
moonLight.shadow.camera.right = shadowBound;
moonLight.shadow.camera.top = shadowBound;
moonLight.shadow.camera.bottom = -shadowBound;
scene.add(moonLight);

// Ground & Roads
const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.9, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 220), roadMat);
roadNS.rotation.x = -Math.PI / 2;
roadNS.position.y = 0.03;
roadNS.receiveShadow = true;
scene.add(roadNS);

const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(220, 14), roadMat);
roadEW.rotation.x = -Math.PI / 2;
roadEW.position.y = 0.03;
roadEW.receiveShadow = true;
scene.add(roadEW);

const dashMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
for (let p = -96; p <= 96; p += 12) {
    if (Math.abs(p) < 10) continue;
    const segNS = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 5), dashMat);
    segNS.rotation.x = -Math.PI / 2;
    segNS.position.set(0, 0.05, p);
    scene.add(segNS);

    const segEW = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.35), dashMat);
    segEW.rotation.x = -Math.PI / 2;
    segEW.position.set(p, 0.05, 0);
    scene.add(segEW);
}

// Snowflakes
const snowCount = 2600;
const snowPos = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 170;
    snowPos[i * 3 + 1] = Math.random() * 58;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 170;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.48, transparent: true, opacity: 0.88 })
);
scene.add(snowPoints);

// Street Lamps
function createLamp(x, z) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 7.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.3 })
    );
    pole.position.y = 3.8;
    pole.castShadow = true;
    group.add(pole);

    const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe699 })
    );
    bulb.position.y = 7.7;
    group.add(bulb);

    const light = new THREE.PointLight(0xffd166, 18, 24, 1.6);
    light.position.set(0, 7.4, 0);
    group.add(light);

    group.position.set(x, 0, z);
    scene.add(group);
}
[[-9, -28], [9, -28], [-9, 28], [9, 28], [-28, -9], [28, -9], [-28, 9], [28, 9]].forEach(([x, z]) => createLamp(x, z));

// Christmas Trees
function createTree(x, z, scale = 1, decorated = false) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4 * scale, 0.62 * scale, 2.2 * scale, 7),
        new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.9 })
    );
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry((2.85 - i * 0.65) * scale, (3.6 - i * 0.5) * scale, 8),
            leafMat
        );
        cone.position.y = (3.2 + i * 1.7) * scale;
        cone.castShadow = true;
        tree.add(cone);
    }

    if (decorated) {
        const star = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.65 * scale, 0),
            new THREE.MeshBasicMaterial({ color: 0xffd166 })
        );
        star.position.y = 8.4 * scale;
        tree.add(star);

        const bulbColors = [0xff0055, 0x00bbf9, 0xfee440, 0x00f5d4];
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const r = (1.35 - (i % 3) * 0.25) * scale;
            const orb = new THREE.Mesh(
                new THREE.SphereGeometry(0.22 * scale, 8, 8),
                new THREE.MeshBasicMaterial({ color: bulbColors[i % bulbColors.length] })
            );
            orb.position.set(Math.cos(angle) * r, (3.3 + (i % 3) * 1.45) * scale, Math.sin(angle) * r);
            tree.add(orb);
        }
    }

    tree.position.set(x, 0, z);
    scene.add(tree);
}
for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2;
    const radius = 58 + (i % 3) * 12;
    createTree(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.85 + (i % 4) * 0.25, i % 5 === 0);
}
createTree(0, 0, 1.35, true);

// Santa 3D Character
const santa = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.6 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcdb2, roughness: 0.7 });

const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 2.2, 14), bodyMat);
torso.position.y = 1.8;
torso.castShadow = true;
santa.add(torso);

const belt = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.18, 0.35, 14), new THREE.MeshStandardMaterial({ color: 0x111827 }));
belt.position.y = 1.65;
santa.add(belt);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 14), skinMat);
head.position.y = 3.35;
head.castShadow = true;
santa.add(head);

const beard = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.1, 10), trimMat);
beard.rotation.x = Math.PI;
beard.position.set(0, 2.95, 0.35);
santa.add(beard);

const hat = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.7, 12), bodyMat);
hat.position.set(0, 4.45, -0.1);
hat.rotation.x = -0.22;
hat.castShadow = true;
santa.add(hat);

const pom = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), trimMat);
pom.position.set(0, 5.25, -0.32);
santa.add(pom);

const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 }));
sack.position.set(0, 2.4, -1.25);
sack.castShadow = true;
santa.add(sack);

const arrowPivot = new THREE.Group();
arrowPivot.position.set(0, 6.2, 0);
const arrowCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.25, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
);
arrowCone.rotation.x = Math.PI / 2;
arrowCone.position.z = 0.85;
arrowPivot.add(arrowCone);
santa.add(arrowPivot);

scene.add(santa);

// Houses & Delivery Zones
const HOUSE_SPOTS = [
    [-22, -22], [-42, -22], [-22, -44],
    [22, -22],  [42, -22],  [22, -44],
    [-22, 22],  [-42, 22],  [22, 22], [42, 22]
];

const houses = [];
const wallPalette = [0xf1faee, 0xe9d8a6, 0x94d2bd, 0xcdb4db, 0xffccd5, 0xa8dadc];
const roofPalette = [0x9b2226, 0x1d3557, 0x2b2d42, 0x6a4c93];

HOUSE_SPOTS.forEach(([x, z], idx) => {
    const g = new THREE.Group();
    const w = 10;
    const h = 7.5 + (idx % 3) * 1.6;
    const dHouse = 9;

    const walls = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, dHouse),
        new THREE.MeshStandardMaterial({ color: wallPalette[idx % wallPalette.length], roughness: 0.8 })
    );
    walls.position.y = h / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    const roof = new THREE.Mesh(
        new THREE.ConeGeometry(8.2, 4.2, 4),
        new THREE.MeshStandardMaterial({ color: roofPalette[idx % roofPalette.length], roughness: 0.75 })
    );
    roof.position.y = h + 2.1;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);

    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.2), winMat);
    win1.position.set(-2.3, 3.6, dHouse / 2 + 0.05);
    g.add(win1);

    const win2 = win1.clone();
    win2.position.x = 2.3;
    g.add(win2);

    const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.4, 32),
        new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.12, dHouse / 2 + 3.2);
    g.add(ring);

    const beaconLight = new THREE.PointLight(0xffd166, 0, 20, 1.5);
    beaconLight.position.set(0, 3.2, dHouse / 2 + 3.2);
    g.add(beaconLight);

    g.position.set(x, 0, z);
    scene.add(g);

    const dropPos = new THREE.Vector3(x, 0.2, z + dHouse / 2 + 3.2);
    houses.push({ group: g, ring, beaconLight, dropPos, delivered: false });
});

// Flying Gifts & Burst Particles
const gifts = [];
const bursts = [];

function spawnGiftTo(targetHouse) {
    const colors = [0xff0055, 0x00bbf9, 0x00f5d4, 0xfee440, 0x9b5de5];
    const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.15, 1.15),
        new THREE.MeshStandardMaterial({ color: colors[Math.floor(Math.random() * colors.length)], roughness: 0.35 })
    );
    box.position.copy(santa.position).add(new THREE.Vector3(0, 3.2, 0));
    box.castShadow = true;
    scene.add(box);
    gifts.push({
        mesh: box,
        start: box.position.clone(),
        end: targetHouse.dropPos.clone().add(new THREE.Vector3(0, 0.6, 0)),
        t: 0,
        targetHouse
    });
}

function spawnBurst(pos) {
    const geom = new THREE.BufferGeometry();
    const count = 48;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
        positions[i * 3] = pos.x;
        positions[i * 3 + 1] = pos.y + 1;
        positions[i * 3 + 2] = pos.z;
        velocities.push(
            (Math.random() - 0.5) * 0.48,
            Math.random() * 0.48 + 0.16,
            (Math.random() - 0.5) * 0.48
        );
    }
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(
        geom,
        new THREE.PointsMaterial({ color: 0xffe66d, size: 0.58, transparent: true, opacity: 1 })
    );
    scene.add(points);
    bursts.push({ points, velocities, life: 1 });
}

// Game State & Controls
const STORAGE_KEY = 'santa3d_best_score_v1';
let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);

let gameState = 'START';
let night = 1;
let score = 0;
let combo = 1;
let comboDecay = 0;
let targetPerNight = 8;
let deliveredInNight = 0;
let timeLeft = 90;
let dashTimer = 0;
let dashCooldown = 0;
const DASH_COOLDOWN_MAX = 55;

const keys = {};
let camYaw = 0;
let camPitch = 0.48;
let camDist = 20;
let isDragging = false;
let lastPointer = { x: 0, y: 0 };

function setupNightTargets() {
    deliveredInNight = 0;
    targetPerNight = Math.min(houses.length, 7 + night);
    timeLeft = Math.max(45, 96 - (night - 1) * 5);

    const shuffled = [...houses].sort(() => Math.random() - 0.5);
    houses.forEach(h => {
        h.delivered = true;
        h.ring.visible = false;
        h.beaconLight.intensity = 0;
    });
    shuffled.slice(0, targetPerNight).forEach(h => {
        h.delivered = false;
        h.ring.visible = true;
        h.beaconLight.intensity = 22;
    });
    updateHUD();
}

function resetGame(startImmediately = true) {
    night = 1;
    score = 0;
    combo = 1;
    comboDecay = 0;
    dashTimer = 0;
    dashCooldown = 0;
    santa.position.set(0, 0, 8);
    santa.rotation.set(0, 0, 0);
    camYaw = 0;
    camPitch = 0.48;
    setupNightTargets();

    gameoverOverlay.classList.add('hidden');
    if (startImmediately) {
        startOverlay.classList.add('hidden');
        gameState = 'PLAYING';
    } else {
        gameState = 'START';
    }
}

function updateHUD() {
    deliveredEl.textContent = `${deliveredInNight} / ${targetPerNight}`;
    nightEl.textContent = night;
    timerEl.textContent = `${Math.ceil(timeLeft)}s`;
    timerEl.classList.toggle('danger', timeLeft <= 15);
    scoreEl.textContent = score;
    comboEl.textContent = `x${combo}`;
}

function triggerGameOver() {
    gameState = 'GAMEOVER';
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    finalNightEl.textContent = night;
    finalScoreEl.textContent = score;
    bestScoreEl.textContent = bestScore;
    gameoverOverlay.classList.remove('hidden');
}

function findNearestTarget() {
    let nearest = null;
    let bestDist = Infinity;
    for (const h of houses) {
        if (h.delivered) continue;
        const dist = santa.position.distanceTo(h.dropPos);
        if (dist < bestDist) {
            bestDist = dist;
            nearest = h;
        }
    }
    return { nearest, bestDist };
}

function tryDeliver() {
    if (gameState !== 'PLAYING') return;
    const { nearest, bestDist } = findNearestTarget();
    if (nearest && bestDist <= 8.8) {
        nearest.delivered = true;
        nearest.ring.visible = false;
        nearest.beaconLight.intensity = 0;
        spawnGiftTo(nearest);
        playThrowSfx();
        setTimeout(() => playDeliverSfx(combo), 160);

        deliveredInNight++;
        score += 100 * combo;
        combo = Math.min(8, combo + 1);
        comboDecay = 7.5;
        updateHUD();

        if (deliveredInNight >= targetPerNight) {
            const bonus = Math.ceil(timeLeft) * 15 + night * 200;
            score += bonus;
            night += 1;
            playNightClearSfx();
            toastEl.textContent = `ผ่านคืนที่ ${night - 1}! โบนัส +${bonus} เข้าสู่คืนที่ ${night}`;
            toastEl.classList.remove('hidden');
            setTimeout(() => toastEl.classList.add('hidden'), 2500);
            setupNightTargets();
        }
    }
}

// Circular Radar Minimap (หมุนตามมุมกล้อง camYaw)
function drawMinimap(elapsed, nearestTarget) {
    const size = minimapCanvas.width;
    const center = size / 2;
    const radius = center - 6;
    const worldRange = 76; // ระยะสูงสุดที่เห็นในวงกลม
    const scale = radius / worldRange;

    minimapCtx.clearRect(0, 0, size, size);
    minimapCtx.save();
    minimapCtx.beginPath();
    minimapCtx.arc(center, center, radius, 0, Math.PI * 2);
    minimapCtx.clip();

    // พื้นหลังเรดาร์ + เส้นระยะ
    minimapCtx.fillStyle = 'rgba(9, 19, 36, 0.92)';
    minimapCtx.fillRect(0, 0, size, size);

    minimapCtx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    minimapCtx.lineWidth = 1;
    [0.35, 0.7].forEach(ratio => {
        minimapCtx.beginPath();
        minimapCtx.arc(center, center, radius * ratio, 0, Math.PI * 2);
        minimapCtx.stroke();
    });

    // แปลงพิกัดโลก (x, z) เป็นพิกัดเรดาร์ที่หมุนตามมุมกล้อง
    function toRadar(wx, wz) {
        const dx = wx - santa.position.x;
        const dz = wz - santa.position.z;
        const cos = Math.cos(-camYaw);
        const sin = Math.sin(-camYaw);
        const rx = dx * cos - dz * sin;
        const rz = dx * sin + dz * cos;
        return { x: center + rx * scale, y: center + rz * scale };
    }

    // วาดถนน 4 ทิศ
    minimapCtx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    minimapCtx.lineWidth = 7;
    const pNorth = toRadar(0, -110);
    const pSouth = toRadar(0, 110);
    const pWest = toRadar(-110, 0);
    const pEast = toRadar(110, 0);
    minimapCtx.beginPath();
    minimapCtx.moveTo(pNorth.x, pNorth.y);
    minimapCtx.lineTo(pSouth.x, pSouth.y);
    minimapCtx.moveTo(pWest.x, pWest.y);
    minimapCtx.lineTo(pEast.x, pEast.y);
    minimapCtx.stroke();

    // วาดตำแหน่งบ้านทั้งหมด
    const pulse = 0.72 + Math.sin(elapsed * 7) * 0.28;
    for (const h of houses) {
        const pos = h.group.position;
        let pt = toRadar(pos.x, pos.z);
        const distPx = Math.hypot(pt.x - center, pt.y - center);
        const isTarget = !h.delivered;
        const isNearest = nearestTarget && h === nearestTarget;

        // หนีบจุดเป้าหมายไว้ที่ขอบเรดาร์ถ้าอยู่นอกวง
        if (distPx > radius - 6) {
            const ang = Math.atan2(pt.y - center, pt.x - center);
            pt = {
                x: center + Math.cos(ang) * (radius - 6),
                y: center + Math.sin(ang) * (radius - 6)
            };
        }

        if (isTarget) {
            minimapCtx.beginPath();
            minimapCtx.arc(pt.x, pt.y, isNearest ? 5.5 + pulse * 1.8 : 4.2, 0, Math.PI * 2);
            minimapCtx.fillStyle = isNearest ? '#ffd166' : '#f77f00';
            minimapCtx.fill();
            minimapCtx.lineWidth = 1.5;
            minimapCtx.strokeStyle = '#fff3b0';
            minimapCtx.stroke();
        } else {
            minimapCtx.beginPath();
            minimapCtx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
            minimapCtx.fillStyle = 'rgba(148, 163, 184, 0.45)';
            minimapCtx.fill();
        }
    }

    // วาดซานต้าตรงกลาง (หันตามการเคลื่อนที่เทียบกับกล้อง)
    const santaScreenAngle = santa.rotation.y - camYaw;
    minimapCtx.save();
    minimapCtx.translate(center, center);
    minimapCtx.rotate(-santaScreenAngle);
    minimapCtx.fillStyle = '#ff595e';
    minimapCtx.strokeStyle = '#ffffff';
    minimapCtx.lineWidth = 1.8;
    minimapCtx.beginPath();
    minimapCtx.moveTo(0, -8);
    minimapCtx.lineTo(6, 6);
    minimapCtx.lineTo(0, 3);
    minimapCtx.lineTo(-6, 6);
    minimapCtx.closePath();
    minimapCtx.fill();
    minimapCtx.stroke();
    minimapCtx.restore();

    minimapCtx.restore();
}

window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyE') tryDeliver();
    if (e.code === 'ShiftLeft' && dashCooldown <= 0 && gameState === 'PLAYING') {
        dashTimer = 14;
        dashCooldown = DASH_COOLDOWN_MAX;
        playDashSfx();
    }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

renderer.domElement.addEventListener('pointerdown', e => {
    isDragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    if (e.button === 0) tryDeliver();
});
window.addEventListener('pointerup', () => { isDragging = false; });
window.addEventListener('pointermove', e => {
    if (!isDragging) return;
    camYaw -= (e.clientX - lastPointer.x) * 0.006;
    camPitch = Math.max(0.22, Math.min(1.1, camPitch + (e.clientY - lastPointer.y) * 0.005));
    lastPointer = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault();
    camDist = Math.max(12, Math.min(36, camDist + e.deltaY * 0.015));
}, { passive: false });

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

startBtn.addEventListener('click', () => {
    startOverlay.classList.add('hidden');
    gameState = 'PLAYING';
});
retryBtn.addEventListener('click', () => resetGame(true));
restartTopBtn.addEventListener('click', () => resetGame(true));
soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? '🔊 เสียง' : '🔇 ปิดเสียง';
});

// Main Loop
const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.getElapsedTime();

    // Snow animation
    const posAttr = snowGeo.getAttribute('position');
    for (let i = 0; i < snowCount; i++) {
        let y = posAttr.getY(i) - (5.6 + (i % 3)) * dt;
        const x = posAttr.getX(i) + Math.sin(elapsed + i) * 0.03;
        if (y < 0) y = 58;
        posAttr.setY(i, y);
        posAttr.setX(i, x);
    }
    posAttr.needsUpdate = true;

    let nearestTargetForMap = null;

    if (gameState === 'PLAYING') {
        timeLeft = Math.max(0, timeLeft - dt);
        if (comboDecay > 0) {
            comboDecay -= dt;
            if (comboDecay <= 0) combo = 1;
        }
        updateHUD();
        if (timeLeft <= 0) triggerGameOver();

        let mx = 0;
        let mz = 0;
        if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) mx += 1;

        if (dashTimer > 0) dashTimer--;
        if (dashCooldown > 0) dashCooldown--;
        dashFillEl.style.width = `${((DASH_COOLDOWN_MAX - dashCooldown) / DASH_COOLDOWN_MAX) * 100}%`;

        const speed = (dashTimer > 0 ? 35 : 16) * dt;
        if (mx !== 0 || mz !== 0) {
            const len = Math.hypot(mx, mz);
            mx /= len;
            mz /= len;
            const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
            const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
            const moveDir = new THREE.Vector3()
                .addScaledVector(right, mx)
                .addScaledVector(forward, -mz)
                .normalize();

            santa.position.addScaledVector(moveDir, speed);
            santa.position.x = Math.max(-68, Math.min(68, santa.position.x));
            santa.position.z = Math.max(-68, Math.min(68, santa.position.z));
            santa.rotation.y = Math.atan2(moveDir.x, moveDir.z);
            santa.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.35;
        } else {
            santa.position.y = THREE.MathUtils.lerp(santa.position.y, 0, 0.2);
        }

        const { nearest, bestDist } = findNearestTarget();
        nearestTargetForMap = nearest;
        if (nearest) {
            arrowPivot.visible = true;
            const dx = nearest.dropPos.x - santa.position.x;
            const dz = nearest.dropPos.z - santa.position.z;
            arrowPivot.rotation.y = Math.atan2(dx, dz);
        } else {
            arrowPivot.visible = false;
        }

        let nearTarget = false;
        for (const h of houses) {
            if (!h.delivered) {
                h.ring.rotation.z = elapsed * 1.45;
                if (santa.position.distanceTo(h.dropPos) <= 8.8) nearTarget = true;
            }
        }
        objectiveBanner.classList.toggle('ready', nearTarget);
        objectiveBanner.innerHTML = nearTarget
            ? 'พร้อมส่งแล้ว! กด <b>E</b> หรือ <b>คลิก</b> เพื่อโยนของขวัญ'
            : `ระยะถึงบ้านถัดไป: <b>${Math.round(bestDist)}m</b> • <b>WASD</b> วิ่ง • <b>Shift</b> พุ่ง`;
    } else {
        nearestTargetForMap = findNearestTarget().nearest;
    }

    // Flying gifts
    for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        g.t += dt * 2.5;
        const p = Math.min(1, g.t);
        g.mesh.position.lerpVectors(g.start, g.end, p);
        g.mesh.position.y += Math.sin(p * Math.PI) * 7.5;
        g.mesh.rotation.x += 0.18;
        g.mesh.rotation.y += 0.22;
        if (p >= 1) {
            spawnBurst(g.end);
            scene.remove(g.mesh);
            gifts.splice(i, 1);
        }
    }

    // Particles
    for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        const attr = b.points.geometry.getAttribute('position');
        for (let j = 0; j < b.velocities.length / 3; j++) {
            attr.setXYZ(
                j,
                attr.getX(j) + b.velocities[j * 3],
                attr.getY(j) + b.velocities[j * 3 + 1],
                attr.getZ(j) + b.velocities[j * 3 + 2]
            );
            b.velocities[j * 3 + 1] -= 0.015;
        }
        attr.needsUpdate = true;
        b.life -= dt * 1.4;
        b.points.material.opacity = Math.max(0, b.life);
        if (b.life <= 0) {
            scene.remove(b.points);
            bursts.splice(i, 1);
        }
    }

    // Third-person camera
    const camX = santa.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const camY = santa.position.y + Math.sin(camPitch) * camDist + 2.5;
    const camZ = santa.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.12);
    camera.lookAt(santa.position.x, santa.position.y + 3.2, santa.position.z);

    drawMinimap(elapsed, nearestTargetForMap);
    renderer.render(scene, camera);
}

setupNightTargets();
animate();