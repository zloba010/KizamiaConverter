// ── Конфигурация форматов ──
const FORMATS = {
  'image/png': { label: 'PNG', kind: 'image', ext: 'png', lossless: true },
  'image/jpeg': { label: 'JPEG', kind: 'image', ext: 'jpg', lossless: false },
  'image/webp': { label: 'WebP', kind: 'image', ext: 'webp', lossless: true },
  'image/avif': { label: 'AVIF', kind: 'image', ext: 'avif', lossless: true },
  'image/jxl': { label: 'JXL', kind: 'image', ext: 'jxl', lossless: true },

  'audio/mpeg': { label: 'MP3', kind: 'audio', ext: 'mp3', lossless: false },
  'audio/wav': { label: 'WAV', kind: 'audio', ext: 'wav', lossless: true },
  'audio/flac': { label: 'FLAC', kind: 'audio', ext: 'flac', lossless: true },
  'audio/ogg': { label: 'OGG', kind: 'audio', ext: 'ogg', lossless: false },
  'audio/mp4': { label: 'M4A / AAC', kind: 'audio', ext: 'm4a', lossless: false },
  'audio/opus': { label: 'Opus', kind: 'audio', ext: 'opus', lossless: false },
  'audio/aiff': { label: 'AIFF', kind: 'audio', ext: 'aiff', lossless: true },

  'text/html': { label: 'HTML', kind: 'document', ext: 'html', lossless: true },
  'text/plain': { label: 'TXT', kind: 'document', ext: 'txt', lossless: true },
  'text/markdown': { label: 'Markdown', kind: 'document', ext: 'md', lossless: true },
  'text/csv': { label: 'CSV', kind: 'document', ext: 'csv', lossless: true },
  'application/json': { label: 'JSON', kind: 'document', ext: 'json', lossless: true },
};

const TARGETS = {
  image: ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/jxl'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/flac', 'audio/ogg', 'audio/mp4', 'audio/opus', 'audio/aiff'],
  document: ['text/html', 'text/plain', 'text/markdown', 'text/csv', 'application/json'],
};

const ACCEPT_BY_KIND = {
  image: 'image/*,.png,.jpg,.jpeg,.webp,.avif,.gif,.bmp,.tiff,.tif,.heic,.heif,.jxl,.svg,.ico',
  audio: 'audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus,.wma,.aiff,.aif,.amr,.ac3',
  document: '.docx,.doc,.xlsx,.xls,.pptx,.odt,.ods,.odp,.rtf,.csv,.md,.markdown,.html,.htm,.txt,.pdf,.epub',
};

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'bmp', 'tiff', 'tif', 'heic', 'heif', 'jxl', 'svg', 'ico'];
const AUDIO_EXTS = ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus', 'wma', 'aiff', 'aif', 'amr', 'ac3'];
const DOC_EXTS = ['docx', 'doc', 'xlsx', 'xls', 'pptx', 'odt', 'ods', 'odp', 'rtf', 'csv', 'md', 'markdown', 'html', 'htm', 'txt', 'pdf', 'epub'];

function detectKind(file) {
  const type = file.type || '';
  const ext = file.name.split('.').pop().toLowerCase();

  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('video/')) return null;
  if (type.startsWith('application/') || type.startsWith('text/')) {
    if (type !== 'application/octet-stream') return 'document';
  }
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (AUDIO_EXTS.includes(ext)) return 'audio';
  if (DOC_EXTS.includes(ext)) return 'document';
  return null;
}

// ── DOM ──
const $ = id => document.getElementById(id);
const step1 = $('step1'), step2 = $('step2'), step3 = $('step3'), step4 = $('step4');
const backToStep1 = $('backToStep1'), backToStep2 = $('backToStep2'), backToStep3 = $('backToStep3');
const dropzone = $('dropzone'), fileInput = $('fileInput'), browseBtn = $('browseBtn');
const fileList = $('fileList'), proceedToFormat = $('proceedToFormat');
const targetFormat = $('targetFormat'), convertBtn = $('convertBtn');
const progress = $('progress'), progressFill = $('progressFill'), progressText = $('progressText');
const errorEl = $('error'), resultList = $('resultList');
const downloadAllBtn = $('downloadAllBtn'), resetSameKindBtn = $('resetSameKindBtn'), goHomeBtn = $('goHomeBtn');
const losslessHint = $('losslessHint');
const fileHint = $('fileHint');

let currentKind = null;
let currentFiles = [];
let currentResults = [];

// ══════════════════════════════════════════════════════════════
// ── Переключение тем (light → dark → glass) ──
// ══════════════════════════════════════════════════════════════
const THEMES = ['light', 'dark', 'glass'];
const THEME_ICONS = ['☀️', '🌙', '💎'];
const THEME_NAMES = { light: 'Светлая', dark: 'Тёмная', glass: 'Стекло' };

let currentThemeIndex = 0;
const savedTheme = localStorage.getItem('kizamiaConverterTheme');
if (THEMES.includes(savedTheme)) {
  currentThemeIndex = THEMES.indexOf(savedTheme);
}

const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');

function applyTheme() {
  const theme = THEMES[currentThemeIndex];
  document.body.setAttribute('data-theme', theme);
  themeIcon.textContent = THEME_ICONS[currentThemeIndex];
  themeToggle.title = `Тема: ${THEME_NAMES[theme]} (нажмите для смены)`;
  localStorage.setItem('kizamiaConverterTheme', theme);
}

themeToggle.addEventListener('click', () => {
  currentThemeIndex = (currentThemeIndex + 1) % THEMES.length;
  applyTheme();
});

applyTheme();

// ══════════════════════════════════════════════════════════════
// ── Шаг 1: выбор темы ──
// ══════════════════════════════════════════════════════════════
document.querySelectorAll('.theme-card').forEach(card => {
  card.addEventListener('click', () => {
    currentKind = card.dataset.kind;
    fileInput.accept = ACCEPT_BY_KIND[currentKind];
    step1.classList.add('hidden');
    step2.classList.remove('hidden');
    currentFiles = [];
    fileList.innerHTML = '';
    fileInput.value = '';
    proceedToFormat.disabled = true;
    fileHint.textContent = `Можно выбрать несколько файлов. Лимит: ${MAX_FILE_SIZE / 1024 / 1024} МБ на файл.`;
  });
});

// ══════════════════════════════════════════════════════════════
// ── Шаг 2: загрузка ──
// ══════════════════════════════════════════════════════════════
browseBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => handleFiles([...e.target.files]));

dropzone.addEventListener('dragover', e => {
  e.preventDefault();
  dropzone.classList.add('dragover');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', e => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  handleFiles([...e.dataTransfer.files]);
});

function handleFiles(files) {
  for (const file of files) {
    if (file.size > MAX_FILE_SIZE) {
      alert(`Файл "${file.name}" слишком большой. Лимит: ${MAX_FILE_SIZE / 1024 / 1024} МБ.`);
      continue;
    }

    const detected = detectKind(file);
    if (!detected) {
      alert(`Файл "${file.name}" не распознан. Пропущен.`);
      continue;
    }
    if (detected !== currentKind) {
      alert(`Файл "${file.name}" не подходит под тему "${currentKind}". Пропущен.`);
      continue;
    }

    if (currentFiles.some(f => f.name === file.name && f.size === file.size)) continue;
    currentFiles.push(file);
    addFileToList(file);
  }
  proceedToFormat.disabled = currentFiles.length === 0;
}

function addFileToList(file) {
  const item = document.createElement('div');
  item.className = 'file-item';
  const span = document.createElement('span');
  span.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} КБ)`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '✕';
  btn.addEventListener('click', () => {
    currentFiles = currentFiles.filter(f => f !== file);
    item.remove();
    proceedToFormat.disabled = currentFiles.length === 0;
  });
  item.appendChild(span);
  item.appendChild(btn);
  fileList.appendChild(item);
}

proceedToFormat.addEventListener('click', () => {
  if (currentFiles.length === 0) return;
  step2.classList.add('hidden');
  step3.classList.remove('hidden');
  populateTargets(currentKind);
});

// ══════════════════════════════════════════════════════════════
// ── Шаг 3: формат и конвертация ──
// ══════════════════════════════════════════════════════════════
function populateTargets(kind) {
  targetFormat.innerHTML = '';
  for (const target of TARGETS[kind]) {
    targetFormat.add(new Option(FORMATS[target].label, target));
  }
  targetFormat.value = TARGETS[kind][0];
  updateConvertBtn();
  updateLosslessHint();
}

function updateConvertBtn() {
  const label = FORMATS[targetFormat.value]?.label || targetFormat.value;
  convertBtn.textContent = `Сконвертировать в ${label}`;
}

function updateLosslessHint() {
  const info = FORMATS[targetFormat.value];
  if (currentKind === 'document') {
    losslessHint.textContent = '';
    losslessHint.className = 'hint';
    return;
  }
  if (info?.lossless) {
    losslessHint.textContent = '✅ Этот формат поддерживает конвертацию без потерь.';
    losslessHint.className = 'hint success';
  } else {
    losslessHint.textContent = '⚠️ Этот формат использует сжатие с потерями. Качество может немного снизиться.';
    losslessHint.className = 'hint warning';
  }
}

targetFormat.addEventListener('change', () => {
  updateConvertBtn();
  updateLosslessHint();
});

convertBtn.addEventListener('click', async () => {
  if (currentFiles.length === 0) return;
  convertBtn.disabled = true;
  errorEl.classList.add('hidden');
  progress.classList.remove('hidden');
  progressFill.style.width = '0%';
  progressText.textContent = '0%';

  const target = targetFormat.value;
  const results = [];
  const errors = [];

  try {
    for (let i = 0; i < currentFiles.length; i++) {
      const file = currentFiles[i];
      const onProgress = pct => {
        const overall = Math.round(((i + pct / 100) / currentFiles.length) * 100);
        progressFill.style.width = overall + '%';
        progressText.textContent = `${overall}% (${i + 1}/${currentFiles.length})`;
      };

      try {
        let blob;
        if (currentKind === 'image') {
          const { convertImage } = await import('./converters/image.js');
          blob = await convertImage(file, target, onProgress);
        } else if (currentKind === 'audio') {
          const { convertAudio } = await import('./converters/audio.js');
          blob = await convertAudio(file, target, onProgress);
        } else {
          const { convertDocument } = await import('./converters/document.js');
          blob = await convertDocument(file, target, onProgress);
        }
        results.push({ name: file.name, blob, target });
      } catch (err) {
        console.error('Ошибка конвертации:', file.name, err);
        errors.push(`${file.name}: ${err.message}`);
      }
    }

    if (results.length === 0) {
      throw new Error('Не удалось сконвертировать ни один файл:\n' + errors.join('\n'));
    }

    currentResults = results;
    showResults(results, errors);
  } catch (err) {
    console.error(err);
    errorEl.textContent = 'Ошибка: ' + err.message;
    errorEl.classList.remove('hidden');
    progress.classList.add('hidden');
    convertBtn.disabled = false;
  }
});

// ══════════════════════════════════════════════════════════════
// ── Шаг 4: результаты ──
// ══════════════════════════════════════════════════════════════
function showResults(results, errors) {
  step3.classList.add('hidden');
  step4.classList.remove('hidden');
  resultList.innerHTML = '';

  for (const { name, blob, target } of results) {
    const ext = FORMATS[target]?.ext || target.split('/').pop();
    const newName = name.replace(/\.[^.]+$/, '') + '.' + ext;
    const url = URL.createObjectURL(blob);

    const item = document.createElement('div');
    item.className = 'result-item';
    const span = document.createElement('span');
    span.textContent = `${newName} (${(blob.size / 1024).toFixed(1)} КБ)`;
    const a = document.createElement('a');
    a.href = url;
    a.download = newName;
    a.textContent = 'Скачать';
    item.appendChild(span);
    item.appendChild(a);
    resultList.appendChild(item);
  }

  if (errors.length > 0) {
    const errDiv = document.createElement('p');
    errDiv.className = 'error';
    errDiv.textContent = 'Не сконвертированы:\n' + errors.join('\n');
    resultList.appendChild(errDiv);
  }

  if (results.length > 1) {
    downloadAllBtn.classList.remove('hidden');
    downloadAllBtn.onclick = () => downloadAllAsZip(results);
  } else {
    downloadAllBtn.classList.add('hidden');
  }
}

async function downloadAllAsZip(results) {
  downloadAllBtn.disabled = true;
  const originalText = downloadAllBtn.textContent;
  downloadAllBtn.textContent = 'Готовлю архив…';

  try {
    const JSZipMod = await import('https://esm.sh/jszip@3.10.1');
    const JSZip = JSZipMod.default || JSZipMod;
    const zip = new JSZip();

    for (const { name, blob, target } of results) {
      const ext = FORMATS[target]?.ext || target.split('/').pop();
      const newName = name.replace(/\.[^.]+$/, '') + '.' + ext;
      zip.file(newName, blob);
    }

    const content = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'KizamiaConverter.zip';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    console.error(err);
    alert('Ошибка создания ZIP: ' + err.message);
  } finally {
    downloadAllBtn.disabled = false;
    downloadAllBtn.textContent = originalText;
  }
}

// ══════════════════════════════════════════════════════════════
// ── Навигация ──
// ══════════════════════════════════════════════════════════════
resetSameKindBtn.addEventListener('click', () => {
  step4.classList.add('hidden');
  step2.classList.remove('hidden');
  currentFiles = [];
  currentResults = [];
  fileList.innerHTML = '';
  resultList.innerHTML = '';
  downloadAllBtn.classList.add('hidden');
  proceedToFormat.disabled = true;
  fileInput.value = '';
  convertBtn.disabled = false;
  progress.classList.add('hidden');
  errorEl.classList.add('hidden');
});

goHomeBtn.addEventListener('click', () => {
  step4.classList.add('hidden');
  step1.classList.remove('hidden');
  currentKind = null;
  currentFiles = [];
  currentResults = [];
  fileList.innerHTML = '';
  resultList.innerHTML = '';
  downloadAllBtn.classList.add('hidden');
  proceedToFormat.disabled = true;
  fileInput.value = '';
  fileInput.accept = '';
  convertBtn.disabled = false;
  progress.classList.add('hidden');
  errorEl.classList.add('hidden');
});

backToStep1.addEventListener('click', () => {
  step2.classList.add('hidden');
  step1.classList.remove('hidden');
  currentKind = null;
  currentFiles = [];
  fileList.innerHTML = '';
  proceedToFormat.disabled = true;
  fileInput.value = '';
  fileInput.accept = '';
});

backToStep2.addEventListener('click', () => {
  step3.classList.add('hidden');
  step2.classList.remove('hidden');
  convertBtn.disabled = false;
  progress.classList.add('hidden');
  errorEl.classList.add('hidden');
});

backToStep3.addEventListener('click', () => {
  step4.classList.add('hidden');
  step3.classList.remove('hidden');
  convertBtn.disabled = false;
  progress.classList.add('hidden');
  errorEl.classList.add('hidden');
});