'use strict';

/* =========================================================================
   1. ข้อมูลชนิดเห็ด (Mushroom Data)
   ========================================================================= */
const mushrooms = {
  oyster: {
    key: 'oyster',
    name: 'เห็ดนางฟ้า',
    scientificName: 'Pleurotus ostreatus',
    icon: '🍄',
    incubationDays: 25,
    fruitingDaysMin: 5,
    fruitingDaysMax: 10,
    incubationTemp: [20, 25],
    fruitingTemp: [15, 20],
    humidity: [80, 95],
    light: [500, 1000]
  },
  enoki: {
    key: 'enoki',
    name: 'เห็ดเข็มทอง',
    scientificName: 'Flammulina velutipes',
    icon: '🍢',
    incubationDays: 30,
    fruitingDaysMin: 8,
    fruitingDaysMax: 13,
    incubationTemp: [18, 18],
    fruitingTemp: [6, 14],
    humidity: [80, 95],
    light: [100, 500]
  },
  straw: {
    key: 'straw',
    name: 'เห็ดฟาง',
    scientificName: 'Volvariella volvacea',
    icon: '🌾',
    incubationDays: 5,
    fruitingDaysMin: 5,
    fruitingDaysMax: 7,
    incubationTemp: [28, 35],
    fruitingTemp: [28, 35],
    humidity: [70, 90],
    light: [500, 1000]
  },
  woodEar: {
    key: 'woodEar',
    name: 'เห็ดหูหนู',
    scientificName: 'Auricularia spp.',
    icon: '👂',
    incubationDays: 30,
    fruitingDaysMin: 10,
    fruitingDaysMax: 17,
    incubationTemp: [20, 25],
    fruitingTemp: [20, 25],
    humidity: [85, 95],
    light: [500, 1000]
  }
};

const DEVICE_LIST = [
  { key: 'fan',     name: 'พัดลม',              icon: '🌀' },
  { key: 'pump',    name: 'ปั๊มน้ำ / พ่นหมอก',   icon: '💦' },
  { key: 'cooling', name: 'เครื่องทำความเย็น',   icon: '❄️' },
  { key: 'heater',  name: 'เครื่องทำความร้อน',   icon: '🔥' },
  { key: 'light',   name: 'ไฟส่องสว่าง',         icon: '💡' }
];

/* =========================================================================
   2. Storage helpers (localStorage)
   ========================================================================= */
const STORAGE_KEYS = {
  selectedMushroom: 'mushroom_selectedMushroom',
  startDate: 'mushroom_cultivationStartDate',
  deviceModes: 'mushroom_deviceModes',      // { fan: 'auto'|'manual', ... }
  deviceStates: 'mushroom_deviceStates',    // { fan: true|false, ... }
  thresholds: 'mushroom_thresholds',        // { tempMin, tempMax, humMin, humMax, lightMin, lightMax }
  systemModes: 'mushroom_systemModes',      // { autoControl, notifications, simulateSensor }
  darkMode: 'mushroom_darkMode',
  sensorHistory: 'mushroom_sensorHistory'
};

function storeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}
function storeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('บันทึกข้อมูลไม่สำเร็จ', e);
  }
}

function getSelectedMushroomKey() {
  return storeGet(STORAGE_KEYS.selectedMushroom, null);
}
function getSelectedMushroom() {
  const key = getSelectedMushroomKey();
  return key && mushrooms[key] ? mushrooms[key] : mushrooms.oyster;
}
function getDefaultThresholds(m) {
  return {
    tempMin: m.fruitingTemp[0],
    tempMax: m.fruitingTemp[1],
    humMin: m.humidity[0],
    humMax: m.humidity[1],
    lightMin: m.light[0],
    lightMax: m.light[1]
  };
}
function getThresholds() {
  const m = getSelectedMushroom();
  return storeGet(STORAGE_KEYS.thresholds, getDefaultThresholds(m));
}
function getDeviceModes() {
  const def = {};
  DEVICE_LIST.forEach(d => def[d.key] = 'auto');
  return storeGet(STORAGE_KEYS.deviceModes, def);
}
function getDeviceStates() {
  const def = {};
  DEVICE_LIST.forEach(d => def[d.key] = false);
  return storeGet(STORAGE_KEYS.deviceStates, def);
}
function getSystemModes() {
  return storeGet(STORAGE_KEYS.systemModes, {
    autoControl: true,
    notifications: true,
    simulateSensor: true
  });
}

/* =========================================================================
   3. Utility
   ========================================================================= */
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function pad2(n) { return n.toString().padStart(2, '0'); }
function formatDateThai(d) {
  const days = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear() + 543}`;
}
function daysBetween(d1, d2) {
  const ms = d2.setHours(0,0,0,0) - d1.setHours(0,0,0,0);
  return Math.floor(ms / 86400000);
}

/* =========================================================================
   4. Navigation (ทุกหน้า)
   ========================================================================= */
function initNavigation() {
  const page = document.body.dataset.page;
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.dataset.navPage === page) link.classList.add('active');
    else link.classList.remove('active');
  });

  // hamburger / drawer
  const hamburger = document.getElementById('hamburgerBtn');
  const drawer = document.getElementById('mobileDrawer');
  const drawerClose = document.getElementById('mobileDrawerClose');
  if (hamburger && drawer) {
    hamburger.addEventListener('click', () => drawer.classList.add('open'));
    drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.classList.remove('open'); });
    if (drawerClose) drawerClose.addEventListener('click', () => drawer.classList.remove('open'));
  }

  // clock
  const clockEl = document.getElementById('sidebarClock');
  if (clockEl) {
    const tick = () => {
      const now = new Date();
      clockEl.textContent = `${formatDateThai(now)} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    };
    tick();
    setInterval(tick, 1000);
  }

  // dark mode
  applyDarkModeFromStorage();
  document.querySelectorAll('[data-action="toggle-dark"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-mode');
      storeSet(STORAGE_KEYS.darkMode, isDark);
      updateDarkToggleLabel();
    });
  });
  updateDarkToggleLabel();
}
function applyDarkModeFromStorage() {
  const isDark = storeGet(STORAGE_KEYS.darkMode, false);
  document.body.classList.toggle('dark-mode', !!isDark);
}
function updateDarkToggleLabel() {
  const isDark = document.body.classList.contains('dark-mode');
  document.querySelectorAll('[data-action="toggle-dark"] .dark-toggle-label').forEach(el => {
    el.textContent = isDark ? '☀ โหมดสว่าง' : '🌙 โหมดมืด';
  });
}

/* =========================================================================
   5. TOAST
   ========================================================================= */
function showToast(message) {
  let toast = document.getElementById('appToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'appToast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span>✓</span><span>${message}</span>`;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

/* =========================================================================
   6. INDEX PAGE — เลือกชนิดเห็ด
   ========================================================================= */
function initIndexPage() {
  const grid = document.getElementById('mushroomGrid');
  if (!grid) return;

  function render() {
    const selectedKey = getSelectedMushroomKey();
    grid.innerHTML = Object.values(mushrooms).map(m => `
      <div class="card mushroom-card ${selectedKey === m.key ? 'selected' : ''}" data-key="${m.key}">
        <span class="picked-badge">✓ เลือกแล้ว</span>
        <div class="mushroom-card-head">
          <div class="mushroom-icon">${m.icon}</div>
          <div>
            <div class="mushroom-name">${m.name}</div>
            <div class="mushroom-sci">${m.scientificName}</div>
          </div>
        </div>
        <div class="mushroom-meta">
          <div class="meta-item"><span class="meta-label">บ่มเส้นใย</span><span class="meta-value">${m.incubationDays} วัน</span></div>
          <div class="meta-item"><span class="meta-label">ออกดอก</span><span class="meta-value">${m.fruitingDaysMin}–${m.fruitingDaysMax} วัน</span></div>
          <div class="meta-item"><span class="meta-label">อุณหภูมิ</span><span class="meta-value">${m.fruitingTemp[0]}–${m.fruitingTemp[1]} °C</span></div>
          <div class="meta-item"><span class="meta-label">ความชื้น</span><span class="meta-value">${m.humidity[0]}–${m.humidity[1]} %RH</span></div>
          <div class="meta-item"><span class="meta-label">แสง</span><span class="meta-value">${m.light[0]}–${m.light[1]} Lux</span></div>
        </div>
        <button class="btn btn-primary btn-block" data-select="${m.key}">
          ${selectedKey === m.key ? '✓ เลือกเห็ดชนิดนี้แล้ว' : 'เลือกเห็ดชนิดนี้'}
        </button>
      </div>
    `).join('');

    grid.querySelectorAll('[data-select]').forEach(btn => {
      btn.addEventListener('click', () => selectMushroom(btn.dataset.select));
    });

    updateSelectionSummary();
  }

  function selectMushroom(key) {
    storeSet(STORAGE_KEYS.selectedMushroom, key);
    // reset thresholds ให้อ้างอิงเห็ดใหม่ที่เลือก
    storeSet(STORAGE_KEYS.thresholds, getDefaultThresholds(mushrooms[key]));
    render();
    showToast(`เลือก "${mushrooms[key].name}" เรียบร้อยแล้ว`);
    document.getElementById('selectionSummary')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function updateSelectionSummary() {
    const summary = document.getElementById('selectionSummary');
    const infoDetail = document.getElementById('infoDetail');
    const key = getSelectedMushroomKey();
    if (!key || !mushrooms[key]) {
      summary?.classList.remove('visible');
      infoDetail?.classList.remove('visible');
      return;
    }
    const m = mushrooms[key];
    summary?.classList.add('visible');
    infoDetail?.classList.add('visible');

    const nameEl = document.getElementById('summaryMushroomName');
    if (nameEl) nameEl.textContent = `${m.icon} ${m.name}`;

    const grid2 = document.getElementById('infoDetailGrid');
    if (grid2) {
      grid2.innerHTML = `
        <div class="info-stat"><span class="info-icon">🧬</span><span class="info-label">ชื่อวิทยาศาสตร์</span><span class="info-value" style="font-style:italic;font-family:var(--font-body);">${m.scientificName}</span></div>
        <div class="info-stat"><span class="info-icon">⏳</span><span class="info-label">ระยะเวลาบ่มเส้นใย</span><span class="info-value">${m.incubationDays} วัน</span></div>
        <div class="info-stat"><span class="info-icon">🌱</span><span class="info-label">ระยะเวลาออกดอก</span><span class="info-value">${m.fruitingDaysMin}–${m.fruitingDaysMax} วัน</span></div>
        <div class="info-stat"><span class="info-icon">🌡</span><span class="info-label">อุณหภูมิบ่มเส้นใย</span><span class="info-value">${m.incubationTemp[0]}–${m.incubationTemp[1]} °C</span></div>
        <div class="info-stat"><span class="info-icon">🌡</span><span class="info-label">อุณหภูมิออกดอก</span><span class="info-value">${m.fruitingTemp[0]}–${m.fruitingTemp[1]} °C</span></div>
        <div class="info-stat"><span class="info-icon">💧</span><span class="info-label">ความชื้นสัมพัทธ์</span><span class="info-value">${m.humidity[0]}–${m.humidity[1]} %RH</span></div>
        <div class="info-stat"><span class="info-icon">☀️</span><span class="info-label">แสงที่เหมาะสม</span><span class="info-value">${m.light[0]}–${m.light[1]} Lux</span></div>
      `;
    }
  }

  document.getElementById('startCultivationBtn')?.addEventListener('click', () => {
    if (!getSelectedMushroomKey()) {
      showToast('กรุณาเลือกชนิดเห็ดก่อนเริ่มการเพาะ');
      return;
    }
    if (!storeGet(STORAGE_KEYS.startDate, null)) {
      storeSet(STORAGE_KEYS.startDate, new Date().toISOString());
    }
    window.location.href = 'dashboard.html';
  });

  render();
}

/* =========================================================================
   7. ระบบจำลอง Sensor (ใช้ร่วมกันได้ทั้งแอป)
   ========================================================================= */
const SensorSimulator = (function () {
  let state = null;

  function seedFromMushroom(m) {
    const t = (m.fruitingTemp[0] + m.fruitingTemp[1]) / 2;
    const h = (m.humidity[0] + m.humidity[1]) / 2;
    const l = (m.light[0] + m.light[1]) / 2;
    return { temperature: t, humidity: h, light: l };
  }

  function init(m) {
    if (!state) state = seedFromMushroom(m);
    return state;
  }

  // ค่ามีแนวโน้ม "walk" อย่างสมจริง ไม่กระโดดสุ่มแบบผิดปกติ
  function step() {
    if (!state) return state;
    state.temperature = clamp(state.temperature + (Math.random() - 0.5) * 0.8, 5, 40);
    state.humidity = clamp(state.humidity + (Math.random() - 0.5) * 2.2, 30, 100);
    state.light = clamp(state.light + (Math.random() - 0.5) * 60, 0, 2000);
    return { ...state };
  }

  function current() { return state ? { ...state } : null; }

  return { init, step, current };
})();

/* =========================================================================
   8. Automatic Control logic
   ========================================================================= */
function evaluateAutomaticControl(sensor, thresholds, modes, states) {
  const next = { ...states };

  // อุณหภูมิ: ป้องกัน heater/cooling ทำงานพร้อมกัน
  if (modes.cooling === 'auto' || modes.fan === 'auto' || modes.heater === 'auto') {
    if (sensor.temperature > thresholds.tempMax) {
      if (modes.fan === 'auto') next.fan = true;
      if (modes.cooling === 'auto') next.cooling = true;
      if (modes.heater === 'auto') next.heater = false;
    } else if (sensor.temperature < thresholds.tempMin) {
      if (modes.heater === 'auto') next.heater = true;
      if (modes.cooling === 'auto') next.cooling = false;
      if (modes.fan === 'auto') next.fan = false;
    } else {
      if (modes.fan === 'auto') next.fan = false;
      if (modes.cooling === 'auto') next.cooling = false;
      if (modes.heater === 'auto') next.heater = false;
    }
  }

  // ความชื้น -> ปั๊มน้ำ/พ่นหมอก
  if (modes.pump === 'auto') {
    if (sensor.humidity < thresholds.humMin) next.pump = true;
    else if (sensor.humidity >= thresholds.humMin) next.pump = false;
  }

  // แสง -> ไฟส่องสว่าง
  if (modes.light === 'auto') {
    if (sensor.light < thresholds.lightMin) next.light = true;
    else if (sensor.light >= thresholds.lightMin) next.light = false;
  }

  return next;
}

function classifyValue(value, min, max) {
  if (value < min) return 'low';
  if (value > max) return 'high';
  return 'ok';
}

/* =========================================================================
   9. DASHBOARD PAGE
   ========================================================================= */
function initDashboardPage() {
  const root = document.getElementById('dashboardRoot');
  if (!root) return;

  const mushroom = getSelectedMushroom();
  let thresholds = getThresholds();
  let modes = getDeviceModes();
  let states = getDeviceStates();
  const systemModes = getSystemModes();

  // header info
  const chipName = document.getElementById('currentMushroomName');
  const chipIcon = document.getElementById('currentMushroomIcon');
  if (chipName) chipName.textContent = mushroom.name;
  if (chipIcon) chipIcon.textContent = mushroom.icon;

  // start date
  let startDateStr = storeGet(STORAGE_KEYS.startDate, null);
  if (!startDateStr) {
    startDateStr = new Date().toISOString();
    storeSet(STORAGE_KEYS.startDate, startDateStr);
  }
  const startDate = new Date(startDateStr);

  SensorSimulator.init(mushroom);

  const history = { temperature: [], humidity: [], light: [], labels: [] };
  let charts = {};

  function currentStageInfo() {
    const today = new Date();
    const elapsed = Math.max(0, daysBetween(new Date(startDate), new Date(today)));
    if (elapsed < mushroom.incubationDays) {
      return {
        stage: 'incubation',
        stageLabel: 'บ่มเส้นใย',
        dayInStage: elapsed,
        totalInStage: mushroom.incubationDays,
        elapsedTotal: elapsed
      };
    }
    const fruitingElapsed = elapsed - mushroom.incubationDays;
    const fruitingTotal = mushroom.fruitingDaysMax;
    if (fruitingElapsed < fruitingTotal) {
      return {
        stage: 'fruiting',
        stageLabel: 'ออกดอก',
        dayInStage: fruitingElapsed,
        totalInStage: fruitingTotal,
        elapsedTotal: elapsed
      };
    }
    return {
      stage: 'harvest',
      stageLabel: 'พร้อมเก็บเกี่ยว',
      dayInStage: fruitingTotal,
      totalInStage: fruitingTotal,
      elapsedTotal: elapsed
    };
  }

  function renderSensorCards(sensor) {
    const tempPct = clamp(((sensor.temperature - 0) / 40) * 100, 2, 100);
    const humPct = clamp(sensor.humidity, 2, 100);
    const lightPct = clamp((sensor.light / 1500) * 100, 2, 100);

    const tempClass = classifyValue(sensor.temperature, thresholds.tempMin, thresholds.tempMax);
    const humClass = classifyValue(sensor.humidity, thresholds.humMin, thresholds.humMax);
    const lightClass = classifyValue(sensor.light, thresholds.lightMin, thresholds.lightMax);

    setSensorCard('temp', sensor.temperature.toFixed(1), '°C', tempPct, tempClass, `${thresholds.tempMin}–${thresholds.tempMax} °C`);
    setSensorCard('hum', sensor.humidity.toFixed(0), '%RH', humPct, humClass, `${thresholds.humMin}–${thresholds.humMax} %RH`);
    setSensorCard('light', sensor.light.toFixed(0), 'Lux', lightPct, lightClass, `${thresholds.lightMin}–${thresholds.lightMax} Lux`);

    return { tempClass, humClass, lightClass };
  }

  function setSensorCard(prefix, value, unit, pct, cls, rangeText) {
    const valueEl = document.getElementById(`${prefix}Value`);
    const fillEl = document.getElementById(`${prefix}Fill`);
    const statusEl = document.getElementById(`${prefix}Status`);
    const rangeEl = document.getElementById(`${prefix}Range`);
    if (valueEl) valueEl.innerHTML = `${value}<span class="unit">${unit}</span>`;
    if (rangeEl) rangeEl.textContent = `ช่วงมาตรฐาน ${rangeText}`;
    const colorMap = { ok: 'var(--color-good)', low: 'var(--color-warn)', high: 'var(--color-bad)' };
    const labelMap = { ok: '✓ ปกติ', low: '▼ ต่ำเกินไป', high: '▲ สูงเกินไป' };
    if (fillEl) { fillEl.style.width = pct + '%'; fillEl.style.background = colorMap[cls]; }
    if (statusEl) {
      statusEl.textContent = labelMap[cls];
      statusEl.style.color = colorMap[cls];
    }
  }

  function overallStatus(classes) {
    const vals = Object.values(classes);
    if (vals.some(v => v === 'high' && (v === classes.tempClass))) { /* noop */ }
    if (vals.includes('high') && (classes.tempClass === 'high')) return 'bad';
    if (vals.includes('low') || vals.includes('high')) return 'warn';
    return 'good';
  }

  function renderSystemStatus(classes) {
    const pill = document.getElementById('systemStatusPill');
    if (!pill) return;
    const status = overallStatus(classes);
    const map = {
      good: { text: '🟢 ระบบทำงานปกติ', cls: '' },
      warn: { text: '🟠 ต้องตรวจสอบ', cls: 'warn' },
      bad: { text: '🔴 ค่าผิดปกติ', cls: 'bad' }
    };
    pill.className = 'status-pill ' + map[status].cls;
    pill.innerHTML = `<span class="dot"></span>${map[status].text}`;
  }

  function renderDevices() {
    const list = document.getElementById('deviceStatusList');
    if (list) {
      list.innerHTML = DEVICE_LIST.map(d => `
        <div class="device-row">
          <span class="device-name"><span class="device-icon">${d.icon}</span>${d.name}</span>
          <span class="device-badge ${states[d.key] ? 'on' : ''}">${states[d.key] ? 'ON' : 'OFF'}</span>
        </div>
      `).join('');
    }

    const controlList = document.getElementById('controlList');
    if (controlList) {
      controlList.innerHTML = DEVICE_LIST.map(d => `
        <div class="control-row">
          <div class="control-row-left">
            <div class="control-icon">${d.icon}</div>
            <div>
              <div class="control-name">${d.name}</div>
              <div class="control-desc">${states[d.key] ? 'กำลังทำงานอยู่' : 'ปิดอยู่'}</div>
            </div>
          </div>
          <div class="control-row-right">
            <select class="mode-select" data-mode-for="${d.key}">
              <option value="auto" ${modes[d.key] === 'auto' ? 'selected' : ''}>Auto</option>
              <option value="manual" ${modes[d.key] === 'manual' ? 'selected' : ''}>Manual</option>
            </select>
            <label class="switch">
              <input type="checkbox" data-toggle-for="${d.key}" ${states[d.key] ? 'checked' : ''} ${modes[d.key] === 'auto' ? 'disabled' : ''}>
              <span class="slider"></span>
            </label>
          </div>
        </div>
      `).join('');

      controlList.querySelectorAll('[data-mode-for]').forEach(sel => {
        sel.addEventListener('change', () => {
          modes[sel.dataset.modeFor] = sel.value;
          storeSet(STORAGE_KEYS.deviceModes, modes);
          renderDevices();
        });
      });
      controlList.querySelectorAll('[data-toggle-for]').forEach(chk => {
        chk.addEventListener('change', () => {
          states[chk.dataset.toggleFor] = chk.checked;
          storeSet(STORAGE_KEYS.deviceStates, states);
          renderDevices();
        });
      });
    }
  }

  function renderTimeline() {
    const info = currentStageInfo();
    const pct = info.stage === 'harvest' ? 100 : clamp((info.dayInStage / info.totalInStage) * 100, 0, 100);

    const circle = document.getElementById('growthRingFill');
    if (circle) {
      const r = 64;
      const circumference = 2 * Math.PI * r;
      circle.style.strokeDasharray = `${circumference}`;
      circle.style.strokeDashoffset = `${circumference * (1 - pct / 100)}`;
    }
    const stageEl = document.getElementById('gr-stage');
    const pctEl = document.getElementById('gr-pct');
    if (stageEl) stageEl.textContent = info.stageLabel;
    if (pctEl) pctEl.textContent = Math.round(pct) + '%';

    const startEl = document.getElementById('tlStart');
    const todayEl = document.getElementById('tlToday');
    const elapsedEl = document.getElementById('tlElapsed');
    const remainEl = document.getElementById('tlRemain');
    const stageProgEl = document.getElementById('tlStageProgress');
    if (startEl) startEl.textContent = formatDateThai(new Date(startDate));
    if (todayEl) todayEl.textContent = formatDateThai(new Date());
    if (elapsedEl) elapsedEl.textContent = info.elapsedTotal + ' วัน';
    if (remainEl) remainEl.textContent = info.stage === 'harvest' ? '0 วัน (พร้อมเก็บเกี่ยว)' : Math.max(0, info.totalInStage - info.dayInStage) + ' วัน';
    if (stageProgEl) stageProgEl.textContent = `${info.stageLabel} · วันที่ ${info.dayInStage} / ${info.totalInStage}`;

    const stages = [
      { key: 'start', label: 'เริ่มเพาะ' },
      { key: 'incubation', label: 'บ่มเส้นใย' },
      { key: 'fruiting', label: 'ออกดอก' },
      { key: 'harvest', label: 'เก็บเกี่ยว' }
    ];
    const order = ['start', 'incubation', 'fruiting', 'harvest'];
    const currentIdx = order.indexOf(info.stage === 'incubation' ? 'incubation' : info.stage);
    const track = document.getElementById('stageTrack');
    if (track) {
      track.innerHTML = stages.map((s, i) => {
        let cls = '';
        if (i < currentIdx || (i === 0 && currentIdx > 0)) cls = 'done';
        if (s.key === info.stage || (i === 0 && info.elapsedTotal === 0)) cls = i === 0 && info.elapsedTotal === 0 ? 'current' : cls;
        if (s.key === info.stage) cls = 'current';
        else if (order.indexOf(s.key) < order.indexOf(info.stage)) cls = 'done';
        return `<div class="stage-node ${cls}"><div class="stage-line"></div><div class="stage-dot"></div><span class="stage-label">${s.label}</span></div>`;
      }).join('');
    }
  }

  function renderAlerts(classes) {
    const panel = document.getElementById('alertList');
    if (!panel) return;
    const now = new Date();
    const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    const items = [
      { label: 'อุณหภูมิ', cls: classes.tempClass, unit: '°C' },
      { label: 'ความชื้น', cls: classes.humClass, unit: '%RH' },
      { label: 'แสง', cls: classes.lightClass, unit: 'Lux' }
    ];
    panel.innerHTML = items.map(it => {
      let icon = '✓', kind = 'ok', msg = `${it.label}อยู่ในระดับเหมาะสม`;
      if (it.cls === 'high') { icon = '⚠'; kind = 'bad'; msg = `${it.label}สูงกว่าค่าที่กำหนด`; }
      else if (it.cls === 'low') { icon = '⚠'; kind = 'warn'; msg = `${it.label}ต่ำกว่าค่าที่กำหนด`; }
      return `<div class="alert-item ${kind}"><span class="alert-icon">${icon}</span><span>${msg}</span><span class="alert-time">${timeStr}</span></div>`;
    }).join('');
  }

  function pushHistory(sensor) {
    const now = new Date();
    const label = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    history.labels.push(label);
    history.temperature.push(Number(sensor.temperature.toFixed(1)));
    history.humidity.push(Number(sensor.humidity.toFixed(0)));
    history.light.push(Number(sensor.light.toFixed(0)));
    const MAX_POINTS = 20;
    if (history.labels.length > MAX_POINTS) {
      history.labels.shift(); history.temperature.shift(); history.humidity.shift(); history.light.shift();
    }
    storeSet(STORAGE_KEYS.sensorHistory, history);
  }

  function initCharts() {
    if (typeof Chart === 'undefined') return;
    const commonOpts = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 6, font: { size: 10 } } },
        y: { grid: { color: 'rgba(150,160,150,0.15)' }, ticks: { font: { size: 10 } } }
      }
    };
    const tempCtx = document.getElementById('tempChart');
    const humCtx = document.getElementById('humChart');
    const lightCtx = document.getElementById('lightChart');
    if (tempCtx) charts.temp = new Chart(tempCtx, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#1F5C3F', backgroundColor: 'rgba(31,92,63,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] }, options: commonOpts });
    if (humCtx) charts.hum = new Chart(humCtx, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#2F6FA6', backgroundColor: 'rgba(47,111,166,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] }, options: commonOpts });
    if (lightCtx) charts.light = new Chart(lightCtx, { type: 'line', data: { labels: [], datasets: [{ data: [], borderColor: '#B87A22', backgroundColor: 'rgba(184,122,34,0.12)', fill: true, tension: 0.35, pointRadius: 0, borderWidth: 2 }] }, options: commonOpts });
  }

  function updateCharts() {
    if (charts.temp) { charts.temp.data.labels = history.labels; charts.temp.data.datasets[0].data = history.temperature; charts.temp.update('none'); }
    if (charts.hum) { charts.hum.data.labels = history.labels; charts.hum.data.datasets[0].data = history.humidity; charts.hum.update('none'); }
    if (charts.light) { charts.light.data.labels = history.labels; charts.light.data.datasets[0].data = history.light; charts.light.update('none'); }
  }

  function tick() {
    const sensor = systemModes.simulateSensor !== false ? SensorSimulator.step() : SensorSimulator.current();
    if (!sensor) return;
    const classes = renderSensorCards(sensor);
    renderSystemStatus(classes);
    if (systemModes.autoControl !== false) {
      states = evaluateAutomaticControl(sensor, thresholds, modes, states);
      storeSet(STORAGE_KEYS.deviceStates, states);
    }
    renderDevices();
    if (systemModes.notifications !== false) renderAlerts(classes);
    pushHistory(sensor);
    updateCharts();
  }

  initCharts();
  renderTimeline();
  tick();
  const intervalMs = 2000 + Math.random() * 3000;
  setInterval(tick, intervalMs);
  setInterval(renderTimeline, 30000);

  // Reset / restart buttons
  document.getElementById('resetCultivationBtn')?.addEventListener('click', () => {
    if (!confirm('ต้องการรีเซ็ตรอบการเพาะปัจจุบันหรือไม่?')) return;
    storeSet(STORAGE_KEYS.startDate, new Date().toISOString());
    showToast('รีเซ็ตรอบการเพาะเรียบร้อยแล้ว');
    setTimeout(() => window.location.reload(), 700);
  });
  document.getElementById('newCycleBtn')?.addEventListener('click', () => {
    window.location.href = 'index.html';
  });
  document.getElementById('exportDataBtn')?.addEventListener('click', () => {
    const data = { mushroom: mushroom.key, startDate: startDateStr, thresholds, history };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mushroom-sensor-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ส่งออกข้อมูล Sensor เรียบร้อยแล้ว');
  });
}

/* =========================================================================
   10. SETTINGS PAGE
   ========================================================================= */
function initSettingsPage() {
  const root = document.getElementById('settingsRoot');
  if (!root) return;

  let selectedKey = getSelectedMushroomKey() || 'oyster';
  let thresholds = getThresholds();
  let modes = getDeviceModes();
  let systemModes = getSystemModes();

  const mushroomSelect = document.getElementById('mushroomSelect');
  if (mushroomSelect) {
    mushroomSelect.innerHTML = Object.values(mushrooms).map(m =>
      `<option value="${m.key}" ${m.key === selectedKey ? 'selected' : ''}>${m.icon} ${m.name}</option>`
    ).join('');
    mushroomSelect.addEventListener('change', () => {
      selectedKey = mushroomSelect.value;
      thresholds = getDefaultThresholds(mushrooms[selectedKey]);
      renderStandardReadout();
      renderThresholdInputs();
    });
  }

  function renderStandardReadout() {
    const m = mushrooms[selectedKey];
    const el = document.getElementById('standardReadout');
    if (!el) return;
    el.innerHTML = `
      <div class="sr-item"><span class="sr-label">อุณหภูมิบ่มเส้นใย</span><span class="sr-value">${m.incubationTemp[0]}–${m.incubationTemp[1]} °C</span></div>
      <div class="sr-item"><span class="sr-label">อุณหภูมิออกดอก</span><span class="sr-value">${m.fruitingTemp[0]}–${m.fruitingTemp[1]} °C</span></div>
      <div class="sr-item"><span class="sr-label">ความชื้น</span><span class="sr-value">${m.humidity[0]}–${m.humidity[1]} %RH</span></div>
      <div class="sr-item"><span class="sr-label">แสง</span><span class="sr-value">${m.light[0]}–${m.light[1]} Lux</span></div>
    `;
  }

  function renderThresholdInputs() {
    setVal('thTempMin', thresholds.tempMin);
    setVal('thTempMax', thresholds.tempMax);
    setVal('thHumMin', thresholds.humMin);
    setVal('thHumMax', thresholds.humMax);
    setVal('thLightMin', thresholds.lightMin);
    setVal('thLightMax', thresholds.lightMax);
  }
  function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v; }
  function readThresholdsFromForm() {
    return {
      tempMin: Number(document.getElementById('thTempMin')?.value ?? thresholds.tempMin),
      tempMax: Number(document.getElementById('thTempMax')?.value ?? thresholds.tempMax),
      humMin: Number(document.getElementById('thHumMin')?.value ?? thresholds.humMin),
      humMax: Number(document.getElementById('thHumMax')?.value ?? thresholds.humMax),
      lightMin: Number(document.getElementById('thLightMin')?.value ?? thresholds.lightMin),
      lightMax: Number(document.getElementById('thLightMax')?.value ?? thresholds.lightMax)
    };
  }

  // system mode switches
  const modeSwitchMap = {
    autoControlSwitch: 'autoControl',
    notificationSwitch: 'notifications',
    simulateSwitch: 'simulateSensor'
  };
  Object.entries(modeSwitchMap).forEach(([elId, key]) => {
    const el = document.getElementById(elId);
    if (el) el.checked = systemModes[key] !== false;
  });

  // device auto/manual selects
  const deviceModeList = document.getElementById('deviceModeList');
  if (deviceModeList) {
    deviceModeList.innerHTML = DEVICE_LIST.map(d => `
      <div class="device-mode-row">
        <span class="device-name"><span class="device-icon">${d.icon}</span>${d.name}</span>
        <select class="mode-select" data-device-mode="${d.key}">
          <option value="auto" ${modes[d.key] === 'auto' ? 'selected' : ''}>Auto</option>
          <option value="manual" ${modes[d.key] === 'manual' ? 'selected' : ''}>Manual</option>
        </select>
      </div>
    `).join('');
  }

  renderStandardReadout();
  renderThresholdInputs();

  document.getElementById('saveSettingsBtn')?.addEventListener('click', () => {
    storeSet(STORAGE_KEYS.selectedMushroom, selectedKey);
    thresholds = readThresholdsFromForm();
    storeSet(STORAGE_KEYS.thresholds, thresholds);

    const newModes = { ...modes };
    document.querySelectorAll('[data-device-mode]').forEach(sel => {
      newModes[sel.dataset.deviceMode] = sel.value;
    });
    modes = newModes;
    storeSet(STORAGE_KEYS.deviceModes, modes);

    const newSystemModes = { ...systemModes };
    Object.entries(modeSwitchMap).forEach(([elId, key]) => {
      const el = document.getElementById(elId);
      if (el) newSystemModes[key] = el.checked;
    });
    systemModes = newSystemModes;
    storeSet(STORAGE_KEYS.systemModes, systemModes);

    showToast('บันทึกการตั้งค่าเรียบร้อยแล้ว');
  });

  document.getElementById('resetSettingsBtn')?.addEventListener('click', () => {
    if (!confirm('ต้องการคืนค่าเริ่มต้นทั้งหมดหรือไม่?')) return;
    thresholds = getDefaultThresholds(mushrooms[selectedKey]);
    renderThresholdInputs();
    showToast('คืนค่าเริ่มต้นเรียบร้อยแล้ว (ยังไม่บันทึก)');
  });
}

/* =========================================================================
   11. Bootstrap
   ========================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initIndexPage();
  initDashboardPage();
  initSettingsPage();
});
