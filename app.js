import { SHADERS } from './shaders/index.js';
import { createStardustSynth } from './audio/stardust-synth.js';

const shell = document.getElementById('app-shell');
const canvas = document.getElementById('shader-canvas');
const deckStrip = document.getElementById('deck-strip');
const presetGrid = document.getElementById('preset-grid');
const controlsMount = document.getElementById('controls-mount');
const shaderDesc = document.getElementById('shader-desc');
const hudCode = document.getElementById('hud-code');
const hudName = document.getElementById('hud-name');

const statFps = document.getElementById('stat-fps');
const statPts = document.getElementById('stat-pts');
const statPtr = document.getElementById('stat-ptr');

const btnAudio = document.getElementById('btn-audio');
const ledAudio = document.getElementById('led-audio');
const labelAudio = document.getElementById('label-audio');
const btnAudioInline = document.getElementById('btn-audio-inline');
const audioVol = document.getElementById('audio-vol');
const audioVolVal = document.getElementById('audio-vol-val');

const btnPause = document.getElementById('btn-pause');
const ledRun = document.getElementById('led-run');
const labelPause = document.getElementById('label-pause');
const btnClean = document.getElementById('btn-clean');
const btnReset = document.getElementById('btn-reset');
const btnExport = document.getElementById('btn-export');
const btnOpenCode = document.getElementById('btn-open-code');
const btnDlJs = document.getElementById('btn-dl-js');
const btnDlHtml = document.getElementById('btn-dl-html');

const codeModal = document.getElementById('code-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const codeOutput = document.getElementById('code-output');
const codeSize = document.getElementById('code-size');
const btnCopyCode = document.getElementById('btn-copy-code');
const btnModalDlJs = document.getElementById('btn-modal-dl-js');
const btnModalDlHtml = document.getElementById('btn-modal-dl-html');
const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));

const synth = createStardustSynth();
let activeShader = SHADERS[0];
let params = { ...activeShader.defaultParams };
let activePresetId = activeShader.presets[0]?.id || null;
let instance = null;
let paused = false;
let activeTab = 'module';

function formatNumber(val, step) {
  if (val >= 1000) return `${Math.round(val / 1000)}K`;
  if (step >= 1) return String(Math.round(val));
  return Number(val).toFixed(2);
}

function renderDeckStrip() {
  deckStrip.innerHTML = '';
  SHADERS.forEach((sh) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `deck-slot${sh.id === activeShader.id ? ' active' : ''}`;
    btn.innerHTML = `<span class="deck-slot-code">${sh.code}</span><span>${sh.name}</span>`;
    btn.addEventListener('click', () => selectShader(sh));
    deckStrip.appendChild(btn);
  });

  // Extensible slot indicator
  const slot = document.createElement('div');
  slot.className = 'deck-slot empty';
  slot.title = 'Add new modules in shaders/index.js';
  slot.innerHTML = `<span>+ DECK-0${SHADERS.length + 1} OPEN</span>`;
  deckStrip.appendChild(slot);
}

function renderPresets() {
  presetGrid.innerHTML = '';
  activeShader.presets.forEach((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-btn${preset.id === activePresetId ? ' active' : ''}`;
    btn.innerHTML = `<span class="preset-dot" style="background:${preset.params.colorPrimary}"></span><span>${preset.label}</span>`;
    btn.addEventListener('click', () => {
      activePresetId = preset.id;
      params = { ...preset.params };
      instance.update(params);
      renderPresets();
      renderControls();
      updateTelemetryStatic();
    });
    presetGrid.appendChild(btn);
  });
}

function renderControls() {
  controlsMount.innerHTML = '';

  activeShader.controlSchema.forEach((group) => {
    const block = document.createElement('div');
    block.className = 'module-block';

    const header = document.createElement('div');
    header.className = 'module-header';
    header.innerHTML = `<span>${group.group}</span>`;
    block.appendChild(header);

    if (group.items) {
      group.items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'control-row';

        const valStr = `${formatNumber(params[item.key], item.step)} ${item.unit}`;
        row.innerHTML = `
          <div class="control-meta">
            <span class="control-name">${item.label}</span>
            <span class="control-val" data-readout="${item.key}">${valStr}</span>
          </div>
          <input
            class="fader"
            type="range"
            min="${item.min}"
            max="${item.max}"
            step="${item.step}"
            value="${params[item.key]}"
          />
        `;

        const input = row.querySelector('input');
        const readout = row.querySelector('[data-readout]');

        input.addEventListener('input', (e) => {
          const v = parseFloat(e.target.value);
          params[item.key] = v;
          activePresetId = null;
          readout.textContent = `${formatNumber(v, item.step)} ${item.unit}`;
          instance.update({ [item.key]: v });
          updateTelemetryStatic();
          document.querySelectorAll('.preset-btn.active').forEach((el) => el.classList.remove('active'));
        });

        block.appendChild(row);
      });
    }

    if (group.colors) {
      const grid = document.createElement('div');
      grid.className = 'color-grid';

      group.colors.forEach((c) => {
        const well = document.createElement('label');
        well.className = 'color-well';
        well.innerHTML = `
          <span class="color-well-label">${c.label}</span>
          <div class="color-well-row">
            <input class="swatch-input" type="color" value="${params[c.key]}" />
            <span class="color-hex">${params[c.key]}</span>
          </div>
        `;
        const input = well.querySelector('input');
        const hexSpan = well.querySelector('.color-hex');

        input.addEventListener('input', (e) => {
          const v = e.target.value;
          params[c.key] = v;
          activePresetId = null;
          hexSpan.textContent = v.toUpperCase();
          instance.update({ [c.key]: v });
          document.querySelectorAll('.preset-btn.active').forEach((el) => el.classList.remove('active'));
        });

        grid.appendChild(well);
      });

      block.appendChild(grid);
    }

    controlsMount.appendChild(block);
  });
}

function updateTelemetryStatic() {
  statPts.textContent = `${Math.round(params.particleCount / 1000)}K`;
}

function selectShader(shader) {
  if (instance) instance.destroy();
  activeShader = shader;
  params = { ...shader.defaultParams };
  activePresetId = shader.presets[0]?.id || null;
  paused = false;
  ledRun.className = 'led led-cyan';
  labelPause.textContent = 'RUN';

  hudCode.textContent = shader.code;
  hudName.textContent = shader.name;
  shaderDesc.textContent = shader.subtitle;

  instance = shader.mount(canvas, params, {
    onFluidStir(normX, normY, speed) {
      synth.onFluidStir(normX, normY, speed);
    },
  });
  renderDeckStrip();
  renderPresets();
  renderControls();
  updateTelemetryStatic();
}

function getGeneratedCode(tab) {
  if (tab === 'module') {
    return activeShader.generateModuleCode(params);
  }
  if (tab === 'html') {
    return activeShader.generateHtmlBundle(params);
  }
  return `<!-- 1. Save "${activeShader.filename}" next to your page -->
<canvas id="celestia-bg" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1"></canvas>

<!-- 2. Mount with your exact parameters -->
<script type="module">
  import { createParticleFlow } from './${activeShader.filename}';

  const flow = createParticleFlow(document.getElementById('celestia-bg'), ${JSON.stringify(params, null, 2)});

  // Optional cleanup: flow.destroy();
</script>`;
}

function refreshModalCode() {
  const code = getGeneratedCode(activeTab);
  codeOutput.textContent = code;
  const kb = (new Blob([code]).size / 1024).toFixed(1);
  codeSize.textContent = `${kb} KB`;
}

function openModal() {
  refreshModalCode();
  codeModal.hidden = false;
}

function closeModal() {
  codeModal.hidden = true;
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function toggleAudio() {
  const on = await synth.setEnabled(!synth.isEnabled());
  ledAudio.className = on ? 'led led-cyan' : 'led led-off';
  labelAudio.textContent = on ? 'SOUND ON' : 'SOUND';
  btnAudioInline.textContent = on ? 'ACTIVE' : 'OFF';
}

btnAudio.addEventListener('click', toggleAudio);
btnAudioInline.addEventListener('click', toggleAudio);
audioVol.addEventListener('input', (e) => {
  const v = parseFloat(e.target.value);
  synth.setVolume(v);
  audioVolVal.textContent = `${Math.round(v * 100)} %`;
});

// Event Wiring
btnPause.addEventListener('click', () => {
  paused = !paused;
  instance.setPaused(paused);
  ledRun.className = paused ? 'led led-off' : 'led led-cyan';
  labelPause.textContent = paused ? 'HOLD' : 'RUN';
});

btnClean.addEventListener('click', () => {
  shell.classList.toggle('clean-mode');
});

btnReset.addEventListener('click', () => {
  activePresetId = activeShader.presets[0]?.id || null;
  params = { ...activeShader.defaultParams };
  instance.update(params);
  renderPresets();
  renderControls();
  updateTelemetryStatic();
});

btnExport.addEventListener('click', openModal);
btnOpenCode.addEventListener('click', openModal);
btnCloseModal.addEventListener('click', closeModal);
codeModal.addEventListener('click', (e) => {
  if (e.target === codeModal) closeModal();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !codeModal.hidden) closeModal();
});

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    refreshModalCode();
  });
});

btnCopyCode.addEventListener('click', async () => {
  const code = getGeneratedCode(activeTab);
  try {
    await navigator.clipboard.writeText(code);
    btnCopyCode.textContent = 'COPIED ✓';
    setTimeout(() => { btnCopyCode.textContent = 'COPY CODE'; }, 1600);
  } catch {
    btnCopyCode.textContent = 'SELECT & COPY';
  }
});

const doDownloadJs = () =>
  downloadFile(activeShader.filename, activeShader.generateModuleCode(params), 'text/javascript;charset=utf-8');

const doDownloadHtml = () =>
  downloadFile(`${activeShader.id}.html`, activeShader.generateHtmlBundle(params), 'text/html;charset=utf-8');

btnDlJs.addEventListener('click', doDownloadJs);
btnDlHtml.addEventListener('click', doDownloadHtml);
btnModalDlJs.addEventListener('click', doDownloadJs);
btnModalDlHtml.addEventListener('click', doDownloadHtml);

// Telemetry loop
setInterval(() => {
  if (!instance) return;
  const { fps, mouse } = instance.getStats();
  statFps.textContent = String(fps).padStart(2, '0');
  const mx = `${mouse.x >= 0 ? '+' : ''}${mouse.x.toFixed(2)}`;
  const my = `${mouse.y >= 0 ? '+' : ''}${mouse.y.toFixed(2)}`;
  statPtr.textContent = `${mx},${my}`;
}, 250);

// Boot
selectShader(SHADERS[0]);
