// Конвертация документов через mammoth, xlsx, marked, turndown, papaparse, pdfjs-dist
export async function convertDocument(file, targetMime, onProgress) {
  const ext = file.name.split('.').pop().toLowerCase();
  onProgress?.(10);

  // ── DOCX ──
  if (ext === 'docx') {
    const mammoth = await import('https://esm.sh/mammoth@1.8.0');
    const arrayBuffer = await file.arrayBuffer();
    onProgress?.(30);

    if (targetMime === 'text/html') {
      const result = await mammoth.convertToHtml({ arrayBuffer });
      onProgress?.(100);
      return new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${result.value}</body></html>`], { type: 'text/html' });
    }
    if (targetMime === 'text/plain') {
      const result = await mammoth.extractRawText({ arrayBuffer });
      onProgress?.(100);
      return new Blob([result.value], { type: 'text/plain' });
    }
    if (targetMime === 'text/markdown') {
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const mod = await import('https://esm.sh/turndown@7.2.0');
      const TurndownService = mod.default || mod;
      const td = new TurndownService();
      const md = td.turndown(result.value);
      onProgress?.(100);
      return new Blob([md], { type: 'text/markdown' });
    }
    throw new Error('DOCX можно конвертировать только в HTML, TXT или MD.');
  }

  // ── XLSX / XLS / ODS ──
  if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
    const XLSXMod = await import('https://esm.sh/xlsx@0.18.5');
    const XLSX = XLSXMod.default || XLSXMod;
    const arrayBuffer = await file.arrayBuffer();
    onProgress?.(30);
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    if (targetMime === 'text/csv') {
      onProgress?.(100);
      return new Blob([XLSX.utils.sheet_to_csv(sheet)], { type: 'text/csv' });
    }
    if (targetMime === 'application/json') {
      const json = XLSX.utils.sheet_to_json(sheet);
      onProgress?.(100);
      return new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    }
    if (targetMime === 'text/html') {
      onProgress?.(100);
      return new Blob([XLSX.utils.sheet_to_html(sheet)], { type: 'text/html' });
    }
    if (targetMime === 'text/plain') {
      onProgress?.(100);
      return new Blob([XLSX.utils.sheet_to_txt(sheet)], { type: 'text/plain' });
    }
    throw new Error('XLSX/XLS/ODS можно конвертировать в CSV, JSON, HTML или TXT.');
  }

  // ── Markdown ──
  if (ext === 'md' || ext === 'markdown') {
    const text = await file.text();
    onProgress?.(50);
    if (targetMime === 'text/html') {
      const mod = await import('https://esm.sh/marked@12.0.0');
      const html = mod.marked.parse(text);
      onProgress?.(100);
      return new Blob([html], { type: 'text/html' });
    }
    if (targetMime === 'text/plain') {
      onProgress?.(100);
      return new Blob([text], { type: 'text/plain' });
    }
    throw new Error('MD можно конвертировать только в HTML или TXT.');
  }

  // ── HTML ──
  if (ext === 'html' || ext === 'htm') {
    const html = await file.text();
    onProgress?.(50);
    if (targetMime === 'text/markdown') {
      const mod = await import('https://esm.sh/turndown@7.2.0');
      const TurndownService = mod.default || mod;
      const td = new TurndownService();
      onProgress?.(100);
      return new Blob([td.turndown(html)], { type: 'text/markdown' });
    }
    if (targetMime === 'text/plain') {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const text = doc.body.textContent || '';
      onProgress?.(100);
      return new Blob([text], { type: 'text/plain' });
    }
    throw new Error('HTML можно конвертировать только в MD или TXT.');
  }

  // ── TXT ──
  if (ext === 'txt') {
    const text = await file.text();
    onProgress?.(50);
    if (targetMime === 'text/html') {
      const escaped = text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      onProgress?.(100);
      return new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre>${escaped}</pre></body></html>`], { type: 'text/html' });
    }
    if (targetMime === 'text/markdown') {
      onProgress?.(100);
      return new Blob([text], { type: 'text/markdown' });
    }
    throw new Error('TXT можно конвертировать только в HTML или MD.');
  }

  // ── CSV ──
  if (ext === 'csv') {
    const text = await file.text();
    onProgress?.(50);
    if (targetMime === 'application/json') {
      const mod = await import('https://esm.sh/papaparse@5.4.1');
      const Papa = mod.default || mod;
      const result = Papa.parse(text, { header: true, skipEmptyLines: true });
      onProgress?.(100);
      return new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
    }
    if (targetMime === 'text/html') {
      const mod = await import('https://esm.sh/papaparse@5.4.1');
      const Papa = mod.default || mod;
      const data = Papa.parse(text, { header: true, skipEmptyLines: true }).data;
      const headers = Object.keys(data[0] || {});
      const rows = data.map(row => '<tr>' + headers.map(h => `<td>${escapeHtml(String(row[h] ?? ''))}</td>`).join('') + '</tr>').join('');
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></body></html>`;
      onProgress?.(100);
      return new Blob([html], { type: 'text/html' });
    }
    throw new Error('CSV можно конвертировать только в JSON или HTML.');
  }

  // ── PDF → TXT ──
  if (ext === 'pdf') {
    if (targetMime !== 'text/plain') {
      throw new Error('PDF в этой версии можно конвертировать только в TXT.');
    }
    const pdfjs = await import('https://esm.sh/pdfjs-dist@3.11.174');
    pdfjs.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    const arrayBuffer = await file.arrayBuffer();
    onProgress?.(20);
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map(item => item.str).join(' ');
      fullText += text + '\n\n';
      onProgress?.(20 + Math.round((i / pdf.numPages) * 80));
    }
    return new Blob([fullText], { type: 'text/plain' });
  }

  // ── RTF ──
  if (ext === 'rtf') {
    if (targetMime !== 'text/plain' && targetMime !== 'text/html') {
      throw new Error('RTF можно конвертировать только в TXT или HTML.');
    }
    const text = await file.text();
    onProgress?.(50);
    const plain = text
      .replace(/\{\\\*[^}]*\}/g, '')
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\[a-z]+-?\d* ?/gi, '')
      .replace(/[{}]/g, '');
    if (targetMime === 'text/plain') {
      onProgress?.(100);
      return new Blob([plain], { type: 'text/plain' });
    }
    const escaped = plain.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    onProgress?.(100);
    return new Blob([`<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre>${escaped}</pre></body></html>`], { type: 'text/html' });
  }

  throw new Error(`Формат .${ext} пока не поддерживается.`);
}

function escapeHtml(s) {
  return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}