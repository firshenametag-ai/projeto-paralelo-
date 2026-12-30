(() => {
  'use strict';
  const fields = [...document.querySelectorAll('[data-key]')];
  const stateKey = 'primetech-curriculo-rascunho-v3';
  const saveState = document.getElementById('saveState');
  const photo = document.getElementById('photoPreview');
  const frame = document.getElementById('photoPicker');
  const photoInput = document.getElementById('photoInput');
  const pdfStatus = document.getElementById('pdfStatus');
  const resume = document.getElementById('resume');
  const previewWrap = document.querySelector('.preview-wrap');
  let photoData = '';
  let previewScale = 1;
  const params = new URLSearchParams(location.search);
  const incomingId = params.get('curriculo');
  const isOwnerView = Boolean(incomingId);

  function syncFooter() {
    const name = document.querySelector('[data-key="name"]').innerText.trim();
    document.getElementById('footerName').textContent = name || 'Nome Completo';
    const contact = document.querySelector('[data-key="contact"]').innerText;
    const match = contact.match(/(?:TEL\\s*:\\s*)([^\\n]+)/i);
    document.getElementById('footerPhone').textContent = match ? match[1].trim() : '(00) 00000-0000';
  }

  function collectData() {
    const data = {};
    fields.forEach((element) => { data[element.dataset.key] = element.innerHTML; });
    data.photo = photoData;
    data.zoom = document.getElementById('zoom').value;
    data.x = document.getElementById('posX').value;
    data.y = document.getElementById('posY').value;
    return data;
  }

  function safeHtml(value) {
    return String(value || '').replace(/<(?!br\\s*\\/?\\s*>)[^>]*>/gi, '').replace(/<br\\s*\\/?\\s*>/gi, '<br>');
  }

  function applyData(data) {
    fields.forEach((element) => {
      if (typeof data[element.dataset.key] === 'string') element.innerHTML = safeHtml(data[element.dataset.key]);
    });
    if (typeof data.photo === 'string' && data.photo.startsWith('data:image/')) {
      photoData = data.photo;
      photo.src = photoData;
      frame.classList.add('has-photo');
    }
    ['zoom', 'x', 'y'].forEach((key) => {
      const id = key === 'x' ? 'posX' : key === 'y' ? 'posY' : 'zoom';
      if (data[key] !== undefined) document.getElementById(id).value = data[key];
    });
    updateCrop(); syncFooter();
  }

  function save() {
    syncFooter();
    if (isOwnerView) return;
    try {
      localStorage.setItem(stateKey, JSON.stringify(collectData()));
      saveState.textContent = 'Rascunho salvo neste dispositivo';
      saveState.classList.remove('save-error');
    } catch (error) {
      console.error('Falha ao salvar rascunho:', error);
      saveState.textContent = 'Não foi possível salvar. Tente uma foto menor.';
      saveState.classList.add('save-error');
    }
  }

  function updateCrop() {
    const zoom = Number(document.getElementById('zoom').value) / 100;
    photo.style.transform = `scale(${zoom})`;
    photo.style.objectPosition = `${document.getElementById('posX').value}% ${document.getElementById('posY').value}%`;
  }

  function fitPreview() {
    if (!previewWrap || !resume) return;
    const available = Math.max(240, previewWrap.clientWidth - 16);
    previewScale = window.matchMedia('(max-width: 900px)').matches ? Math.min(1, available / 768) : 1;
    resume.style.zoom = String(previewScale);
    previewWrap.style.height = window.matchMedia('(max-width: 900px)').matches
      ? `${Math.ceil(1086 * previewScale + 24)}px` : '';
  }
  window.addEventListener('resize', fitPreview, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(fitPreview, 120), { passive: true });

  function restore() {
    try { applyData(JSON.parse(localStorage.getItem(stateKey) || '{}')); }
    catch (error) { console.warn('Não foi possível recuperar o rascunho:', error); }
  }

  frame.addEventListener('click', () => { if (!isOwnerView) photoInput.click(); });

  function prepareImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Não foi possível ler a fotografia.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('O arquivo selecionado não é uma imagem válida.'));
        image.onload = () => {
          const maxSide = 1600;
          const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * ratio));
          canvas.height = Math.max(1, Math.round(image.height * ratio));
          const context = canvas.getContext('2d');
          if (!context) return reject(new Error('Não foi possível processar a fotografia.'));
          context.imageSmoothingEnabled = true;
          context.imageSmoothingQuality = 'high';
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  photoInput.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Selecione um arquivo de imagem.'); photoInput.value = ''; return; }
    try {
      photoData = await prepareImage(file); photo.src = photoData;
      if (photo.decode) await photo.decode();
      frame.classList.add('has-photo'); updateCrop(); save();
    } catch (error) { alert(error.message || 'Não foi possível carregar a fotografia.'); }
  });

  fields.forEach((element) => element.addEventListener('input', save));
  ['zoom', 'posX', 'posY'].forEach((id) => document.getElementById(id).addEventListener('input', () => { updateCrop(); save(); }));
  document.getElementById('removePhoto').addEventListener('click', () => {
    if (isOwnerView) return;
    photoData = ''; photo.removeAttribute('src'); frame.classList.remove('has-photo'); photoInput.value = ''; save();
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (!isOwnerView && confirm('Apagar o rascunho salvo neste navegador?')) { localStorage.removeItem(stateKey); location.reload(); }
  });

  async function waitForImages(element) {
    const images = [...element.querySelectorAll('img')];
    await Promise.all(images.map(async (img) => {
      if (!img.src) return;
      if (img.decode) { try { await img.decode(); } catch (_) {} }
      else if (!img.complete) await new Promise(resolve => { img.onload = resolve; img.onerror = resolve; });
    }));
  }

  async function makePdf() {
    if (typeof window.html2pdf !== 'function') throw new Error('O gerador de PDF não carregou. Verifique a internet.');
    syncFooter();
    await document.fonts.ready;
    await waitForImages(resume);
    const name = (document.querySelector('[data-key="name"]').innerText.trim() || 'curriculo')
      .normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const options = { margin: 0, filename: `${name}-curriculo.pdf`, image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 3, useCORS: true, backgroundColor: '#ffffff', logging: false, width: 768, height: 1086, windowWidth: 768, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] } };
    const previousZoom = resume.style.zoom;
    const previousHeight = previewWrap.style.height;
    resume.style.zoom = '1';
    previewWrap.style.height = '';
    try {
      const blob = await window.html2pdf().set(options).from(resume).outputPdf('blob');
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href = url; link.download = options.filename; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } finally {
      resume.style.zoom = previousZoom || '';
      previewWrap.style.height = previousHeight || '';
    }
  }

  async function loadIncoming() {
    const response = await fetch(`/.netlify/functions/resumes?id=${encodeURIComponent(incomingId)}`);
    const result = await response.json();
    if (!response.ok || !result.data) throw new Error(result.error || 'Este link não existe ou expirou.');
    applyData(result.data);
    await waitForImages(resume);
    document.getElementById('ownerBar').hidden = false;
    document.querySelector('.instructions').hidden = true;
    document.getElementById('saveState').textContent = 'Visualização do currículo recebido';
    fields.forEach((element) => { element.contentEditable = 'false'; element.setAttribute('aria-readonly', 'true'); });
    frame.style.cursor = 'default';
    document.getElementById('resetBtn').hidden = true;
    document.querySelector('.topbar').classList.add('owner-mode');
    document.title = 'Currículo recebido — Prime Tech';
  }

  const sendButton = document.getElementById('sendResumeBtn');
  if (sendButton) sendButton.addEventListener('click', async () => {
    sendButton.disabled = true; sendButton.textContent = 'Preparando link...';
    pdfStatus.textContent = 'Enviando os dados com segurança para criar o link do currículo...';
    try {
      const response = await fetch('/.netlify/functions/resumes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: collectData() })
      });
      const result = await response.json();
      if (!response.ok || !result.id) throw new Error(result.error || 'Não foi possível criar o link.');
      const shareUrl = `${location.origin}${location.pathname}?curriculo=${encodeURIComponent(result.id)}`;
      const message = encodeURIComponent(`Olá, Prime Tech! Finalizei meu currículo. Segue o link para visualizar: ${shareUrl}`);
      pdfStatus.textContent = 'Link criado! Abrindo a conversa oficial da Prime Tech no WhatsApp.';
      location.href = `https://wa.me/5563992764658?text=${message}`;
    } catch (error) {
      console.error(error); pdfStatus.textContent = error.message || 'Erro ao enviar. Tente novamente.';
      sendButton.disabled = false; sendButton.textContent = 'Enviar currículo para a Prime Tech';
    }
  });

  document.getElementById('ownerPdfBtn').addEventListener('click', async () => {
    const button = document.getElementById('ownerPdfBtn'); button.disabled = true; button.textContent = 'Gerando PDF...';
    try { await makePdf(); } catch (error) { alert(error.message); }
    finally { button.disabled = false; button.textContent = 'Baixar currículo em PDF'; }
  });

  async function start() {
    fitPreview();
    if (isOwnerView) {
      try { await loadIncoming(); }
      catch (error) { document.querySelector('.instructions').hidden = false; document.querySelector('.instructions h1').textContent = 'Link indisponível';
        document.querySelector('.instructions p:not(.eyebrow)').textContent = error.message; document.getElementById('sendResumeBtn').hidden = true; }
    } else restore();
    syncFooter();
    fitPreview();
  }
  start();
})();
