(() => {
  'use strict';

  const PAGE = { width: 1193, height: 1686, scale: 2 };
  const canvas = document.getElementById('resumeCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const experienceFields = Array.from({ length: 4 }, (_, i) => [`exp${i + 1}Company`, `exp${i + 1}Role`, `exp${i + 1}Period`, `exp${i + 1}City`]).flat();
  const fields = ['name','civilStatus','civilStatusOther','birthDate','phone','email','cnh','city','uf','address','addressNumber','complement','neighborhood','cep','educationLevel','education', ...experienceFields];
  const stateKey = 'primetech-curriculo-modelo-fixo-v3';
  const saveState = document.getElementById('saveState');
  const pdfStatus = document.getElementById('pdfStatus');
  const photoInput = document.getElementById('photoInput');
  const photoControls = document.getElementById('photoControls');
  const params = new URLSearchParams(location.search);
  const incomingId = params.get('curriculo');
  const isOwnerView = Boolean(incomingId);
  let adminPassword = '';
  let adminEditing = false;
  const values = Object.fromEntries(fields.map(id => [id, '']));
  let photoData = '';
  let photoImage = null;
  let brandImage = new Image();
  let brandReady = false;

  brandImage.onload = () => { brandReady = true; render(); };
  brandImage.onerror = () => { brandReady = false; render(); };
  brandImage.src = 'assets/image1.jpeg';

  function value(id) {
    if (id === 'civilStatus') return String(document.getElementById('civilStatusOther')?.value || document.getElementById('civilStatus')?.value || '').trim();
    if (id === 'education') return [document.getElementById('educationLevel')?.value, document.getElementById('education')?.value].filter(Boolean).join(' — ').trim();
    if (id === 'courses') return Array.from(document.querySelectorAll('.course-input')).map(input => input.value.trim()).filter(Boolean).join('\n');
    if (id === 'city') return [document.getElementById('city')?.value, document.getElementById('uf')?.value].filter(Boolean).join(' / ').trim();
    if (id === 'address') return [document.getElementById('address')?.value, document.getElementById('addressNumber')?.value ? 'Nº ' + document.getElementById('addressNumber').value : '', document.getElementById('complement')?.value].filter(Boolean).join(', ').trim();
    return String(document.getElementById(id)?.value ?? values[id] ?? '').trim();
  }

  function allExperienceIds() {
    return Array.from(document.querySelectorAll('[data-experience-card] input')).map(input => input.id);
  }

  function addCourse(initialValue = '') {
    const list = document.getElementById('coursesList');
    const index = list.querySelectorAll('.course-input').length + 1;
    const label = document.createElement('label');
    label.textContent = 'Curso ' + index;
    const input = document.createElement('input');
    input.className = 'course-input';
    input.maxLength = 100;
    input.placeholder = 'Nome do curso';
    input.value = initialValue;
    label.appendChild(input);
    list.appendChild(label);
  }

  function addExperience(index, data = {}) {
    const list = document.getElementById('experienceList');
    const template = list.querySelector('[data-experience-card]');
    const card = template.cloneNode(true);
    card.querySelector('strong').textContent = 'Experiência ' + index;
    card.querySelectorAll('[id]').forEach(input => {
      const match = input.id.match(/^exp\d+(Company|Role|Period|City)$/);
      if (match) {
        input.id = 'exp' + index + match[1];
        input.value = data[input.id] || '';
      }
    });
    list.appendChild(card);
  }

  function ensureExperienceCount(count) {
    const list = document.getElementById('experienceList');
    while (list.querySelectorAll('[data-experience-card]').length < count) {
      addExperience(list.querySelectorAll('[data-experience-card]').length + 1);
    }
  }

  function collectData() {
    const data = {};
    fields.forEach(id => { data[id] = document.getElementById(id)?.value ?? ''; });
    allExperienceIds().forEach(id => { data[id] = document.getElementById(id)?.value ?? ''; });
    data.courses = value('courses');
    data.courseItems = Array.from(document.querySelectorAll('.course-input')).map(input => input.value.trim()).filter(Boolean);
    data.photo = photoData;
    data.zoom = Number(document.getElementById('zoom').value || 100);
    data.x = Number(document.getElementById('posX').value || 50);
    data.y = Number(document.getElementById('posY').value || 50);
    return data;
  }

  function applyData(data) {
    // Compatibilidade com links antigos que ainda guardam a experiência em um único texto.
    if (typeof data.experience === 'string' && !data.exp1Company) data.exp1Company = data.experience;
    const experienceNumbers = Object.keys(data).map(key => key.match(/^exp(\d+)(Company|Role|Period|City)$/)?.[1]).filter(Boolean).map(Number);
    ensureExperienceCount(Math.max(4, ...experienceNumbers, 4));
    fields.forEach(id => {
      const input = document.getElementById(id);
      if (input && typeof data[id] === 'string') input.value = data[id];
    });
    allExperienceIds().forEach(id => {
      const input = document.getElementById(id);
      if (input && typeof data[id] === 'string') input.value = data[id];
    });
    const coursesList = document.getElementById('coursesList');
    coursesList.innerHTML = '';
    const savedCourses = Array.isArray(data.courseItems) ? data.courseItems : String(data.courses || '').split(/\r?\n/).filter(Boolean);
    (savedCourses.length ? savedCourses : ['']).forEach(course => addCourse(course));
    photoData = '';
    photoImage = null;
    photoControls.hidden = true;
    if (typeof data.photo === 'string' && data.photo.startsWith('data:image/')) {
      photoData = data.photo;
      photoImage = new Image();
      photoImage.onload = render;
      photoImage.src = photoData;
      photoControls.hidden = false;
    }
    document.getElementById('zoom').value = data.zoom ?? 100;
    document.getElementById('posX').value = data.x ?? 50;
    document.getElementById('posY').value = data.y ?? 50;
    render();
  }

  function save() {
    if (isOwnerView) return;
    try {
      localStorage.setItem(stateKey, JSON.stringify(collectData()));
      saveState.textContent = 'Rascunho salvo neste dispositivo';
      saveState.classList.remove('save-error');
    } catch (error) {
      saveState.textContent = 'Não foi possível salvar a foto neste dispositivo';
      saveState.classList.add('save-error');
    }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(stateKey) || '{}');
      applyData(saved);
    } catch (error) {
      console.warn('Rascunho não pôde ser recuperado:', error);
    }
  }

  function setFont(font, color = '#111') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
  }

  function fitLine(text, maxWidth, family, weight, startSize, minSize, color = '#111') {
    let size = startSize;
    do {
      setFont(`${weight} ${size}px ${family}`, color);
      if (ctx.measureText(text).width <= maxWidth || size <= minSize) break;
      size -= 1;
    } while (size >= minSize);
    ctx.fillText(text, 0, 0);
    return size;
  }

  function drawCentered(text, x, y, maxWidth, family, weight, size, minSize = size) {
    if (!text) return;
    let fontSize = size;
    do {
      setFont(`${weight} ${fontSize}px ${family}`);
      if (ctx.measureText(text).width <= maxWidth || fontSize <= minSize) break;
      fontSize -= 1;
    } while (fontSize >= minSize);
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }

  function wrapText(text, maxWidth, font) {
    const lines = [];
    const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
    ctx.font = font;
    for (const paragraph of paragraphs) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); continue; }
      let line = '';
      for (const word of words) {
        const candidate = line ? line + ' ' + word : word;
        if (line && ctx.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  function drawRightLines(lines, x, firstY, lineHeight, maxWidth, font, minSize = 17) {
    let size = Number(font.match(/(\d+)px/)?.[1] || 22);
    let all = [];
    while (size >= minSize) {
      all = [];
      const f = font.replace(/\d+px/, size + 'px');
      for (const line of lines) all.push(...wrapText(line, maxWidth, f));
      if (all.length <= 3) break;
      size--;
    }
    ctx.textAlign = 'right';
    setFont(font.replace(/\d+px/, size + 'px'));
    all.slice(0,3).forEach((line, i) => ctx.fillText(line, x, firstY + i * lineHeight));
    ctx.textAlign = 'left';
  }

  function drawSectionHeading(text, y) {
    setFont('bold 23px Georgia, "Times New Roman", serif');
    ctx.fillText('•', 164, y);
    ctx.fillText(text, 196, y);
  }

  function drawBulletBlock(text, y, maxHeight, maxLines, baseSize = 22) {
    if (!text) return;
    let size = baseSize;
    let lines = [];
    const maxWidth = 875;
    while (size >= 15) {
      const font = `${size}px Georgia, "Times New Roman", serif`;
      lines = wrapText(text, maxWidth - 34, font);
      if (lines.length <= maxLines && lines.length * (size + 7) <= maxHeight) break;
      size--;
    }
    const lineHeight = Math.min(size + 8, maxHeight / Math.max(1, Math.min(lines.length, maxLines)));
    setFont(`${size}px Georgia, "Times New Roman", serif`);
    lines.slice(0, maxLines).forEach((line, index) => {
      ctx.fillText('➢', 164, y + index * lineHeight);
      ctx.fillText(line, 196, y + index * lineHeight);
    });
    return lines.length > maxLines;
  }

  function drawStaticAdditional() {
    drawSectionHeading('INFORMAÇÕES ADICIONAIS', 995);
    setFont('22px Georgia, "Times New Roman", serif');
    ctx.fillText('•', 164, 1030);
    ctx.fillText('Facilidade para trabalhar em equipe.', 196, 1030);
    ctx.fillText('•', 164, 1062);
    ctx.fillText('Responsável, pontual e dedicado(a).', 196, 1062);
  }

  function drawPhoto() {
    const x = 84, y = 161, w = 118, h = 156;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#4e83bd';
    ctx.fillRect(x, y, w, h);
    if (photoImage && photoImage.complete && photoImage.naturalWidth) {
      const zoom = Number(document.getElementById('zoom').value || 100) / 100;
      const px = Number(document.getElementById('posX').value || 50) / 100;
      const py = Number(document.getElementById('posY').value || 50) / 100;
      const scale = Math.max(w / photoImage.naturalWidth, h / photoImage.naturalHeight) * zoom;
      const dw = photoImage.naturalWidth * scale;
      const dh = photoImage.naturalHeight * scale;
      const dx = x + (w - dw) * px;
      const dy = y + (h - dh) * py;
      ctx.drawImage(photoImage, dx, dy, dw, dh);
    } else {
      setFont('18px Arial', '#fff');
      ctx.textAlign = 'center';
      ctx.fillText('FOTO', x + w / 2, y + h / 2 + 6);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#234b77';
    ctx.strokeRect(80, 157, 126, 164);
  }

  function drawTemplate() {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE.width, PAGE.height);

    // Geometria do cabeçalho reproduzida a partir dos modelos PDF e Word enviados.
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(380, 0); ctx.lineTo(0, 337); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#397db8';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(380, 0); ctx.lineTo(0, 337); ctx.stroke();

    if (brandReady) {
      const iw = brandImage.naturalWidth || 1;
      const ih = brandImage.naturalHeight || 1;
      const ratio = Math.min(143 / iw, 81 / ih);
      const w = iw * ratio, h = ih * ratio;
      ctx.drawImage(brandImage, (143 - w) / 2, (81 - h) / 2, w, h);
    }
    setFont('bold 16px Arial', '#347bb9');
    ctx.fillText('CURRICULUM', 171, 42);

    drawPhoto();

    // Linha horizontal e posição do rodapé iguais ao modelo original.
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(131, 1337);
    ctx.lineTo(1120, 1337);
    ctx.stroke();
  }

  function drawResume() {
    drawTemplate();

    const name = value('name');
    const city = value('city');
    const address = value('address');
    const neighborhood = value('neighborhood');
    const cep = value('cep');
    const civil = value('civilStatus');
    const birth = value('birthDate');
    const email = value('email');
    const cnh = value('cnh').toUpperCase().replace(/[^A-Z]/g, '');
    const phone = value('phone');

    drawCentered(name, 744, 111, 650, 'Arial', 'bold', 42, 24);

    const addressLines = [
      [city, address].filter(Boolean).join(', '),
      neighborhood ? 'Bairro: ' + neighborhood : '',
      cep ? 'CEP: ' + cep : ''
    ].filter(Boolean);
    drawRightLines(addressLines, 1120, 204, 29, 500, '24px Georgia, "Times New Roman", serif', 17);

    const personal = [civil ? 'ESTADO CIVIL: ' + civil : '', birth ? 'DATA DE NASC: ' + birth : ''].filter(Boolean).join('   ');
    drawCentered(personal, 650, 335, 820, 'Georgia, "Times New Roman", serif', 'normal', 23, 17);
    drawCentered(phone, 650, 368, 500, 'Georgia, "Times New Roman", serif', 'bold', 23, 18);
    drawCentered(email, 650, 400, 700, 'Georgia, "Times New Roman", serif', 'normal', 22, 16);
    if (cnh) drawCentered('CNH: ' + cnh, 650, 432, 500, 'Georgia, "Times New Roman", serif', 'normal', 22, 16);

    drawSectionHeading('FORMAÇÃO', 495);
    const educationOverflow = drawBulletBlock(value('education'), 530, 54, 2, 22);

    drawSectionHeading('CURSOS', 580);
    const coursesOverflow = drawBulletBlock(value('courses'), 615, 54, 2, 22);

    drawSectionHeading('EXPERIÊNCIA PROFISSIONAL', 650);
    const experienceLines = [];
    const experienceCount = document.querySelectorAll('[data-experience-card]').length;
    for (let i = 1; i <= experienceCount; i++) {
      const company = value(`exp${i}Company`);
      const role = value(`exp${i}Role`);
      const period = value(`exp${i}Period`);
      const expCity = value(`exp${i}City`);
      if (![company, role, period, expCity].some(Boolean)) continue;
      const firstLine = [company && `Empresa: ${company}`, role && `Cargo: ${role}`].filter(Boolean).join('  |  ');
      const secondLine = [period && `Período: ${period}`, expCity && `Cidade: ${expCity}`].filter(Boolean).join('  |  ');
      if (firstLine) experienceLines.push(firstLine);
      if (secondLine) experienceLines.push(secondLine);
    }
    const experienceOverflow = drawBulletBlock(experienceLines.join('\n'), 695, 275, 10, 20);

    drawStaticAdditional();

    // O rodapé conserva a linha e a posição do modelo original.
    setFont('bold 42px Arial');
    ctx.textAlign = 'center';
    ctx.fillText(name, 596, 1395);
    setFont('bold 25px Georgia, "Times New Roman", serif');
    ctx.fillText(phone, 596, 1442);
    ctx.textAlign = 'left';

    if (educationOverflow || coursesOverflow || experienceOverflow) {
      pdfStatus.textContent = 'Atenção: reduza o texto de formação, cursos ou experiências para caber no espaço fixo do modelo.';
    } else if (!isOwnerView) {
      pdfStatus.textContent = '';
    }
  }

  function render() {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(PAGE.scale, 0, 0, PAGE.scale, 0, 0);
    drawResume();
  }

  async function prepareImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Não foi possível ler a fotografia.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('O arquivo escolhido não é uma imagem válida.'));
        image.onload = () => {
          const maxSide = 1800;
          const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
          const temp = document.createElement('canvas');
          temp.width = Math.max(1, Math.round(image.width * ratio));
          temp.height = Math.max(1, Math.round(image.height * ratio));
          const c = temp.getContext('2d');
          c.imageSmoothingEnabled = true;
          c.imageSmoothingQuality = 'high';
          c.drawImage(image, 0, 0, temp.width, temp.height);
          resolve(temp.toDataURL('image/jpeg', 0.88));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function makePdf() {
    if (!window.jspdf?.jsPDF) throw new Error('O gerador de PDF não carregou. Verifique a conexão com a internet.');
    if (brandImage.complete && brandImage.decode) { try { await brandImage.decode(); } catch (_) {} }
    if (photoImage?.decode) { try { await photoImage.decode(); } catch (_) {} }
    render();
    const name = (value('name') || 'curriculo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
    const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const image = canvas.toDataURL('image/png');
    pdf.addImage(image, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    pdf.save(`${name}-curriculo.pdf`);
  }

  async function loadIncoming() {
    if (!adminPassword) {
      const password = prompt('Este currículo é protegido. Digite a senha administrativa da Prime Tech:');
      if (!password) throw new Error('Acesso protegido. Digite a senha administrativa para visualizar o currículo.');
      const authResponse = await fetch('/api/resumes?action=auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const authResult = await authResponse.json();
      if (!authResponse.ok || !authResult.authorized) throw new Error(authResult.error || 'Senha administrativa incorreta.');
      adminPassword = password;
    }
    const response = await fetch(`/api/resumes?id=${encodeURIComponent(incomingId)}`, {
      cache: 'no-store',
      headers: { 'Authorization': `Bearer ${adminPassword}` }
    });
    const result = await response.json();
    if (!response.ok || !result.data) throw new Error(result.error || 'Este link não existe ou expirou.');
    applyData(result.data);
    document.body.classList.add('owner-view');
    document.getElementById('ownerBar').hidden = false;
    document.getElementById('editorPanel').hidden = true;
    document.getElementById('resetBtn').hidden = true;
    document.getElementById('sendResumeBtn').hidden = true;
    document.body.classList.remove('owner-editing');
    adminEditing = false;
    document.getElementById('ownerEditBtn').hidden = false;
    document.getElementById('ownerSaveBtn').hidden = true;
    document.getElementById('ownerCancelBtn').hidden = true;
    document.querySelector('.topbar').classList.add('owner-mode');
    saveState.textContent = 'Visualização do currículo recebido';
  }

  document.getElementById('choosePhoto').addEventListener('click', () => {
    if (!isOwnerView || adminEditing) photoInput.click();
  });

  photoInput.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Escolha um arquivo de imagem.');
      photoInput.value = '';
      return;
    }
    try {
      photoData = await prepareImage(file);
      photoImage = new Image();
      photoImage.onload = () => { photoControls.hidden = false; render(); save(); };
      photoImage.onerror = () => alert('Não foi possível abrir a fotografia.');
      photoImage.src = photoData;
    } catch (error) {
      alert(error.message || 'Não foi possível carregar a fotografia.');
    }
  });

  document.getElementById('removePhoto').addEventListener('click', () => {
    if (isOwnerView && !adminEditing) return;
    photoData = '';
    photoImage = null;
    photoInput.value = '';
    photoControls.hidden = true;
    render();
    save();
  });

  document.getElementById('editorPanel').addEventListener('input', () => {
    render();
    save();
  });
  document.getElementById('editorPanel').addEventListener('change', () => {
    render();
    save();
  });

  document.getElementById('addCourseBtn').addEventListener('click', () => addCourse());
  document.getElementById('addExperienceBtn').addEventListener('click', () => {
    addExperience(document.querySelectorAll('[data-experience-card]').length + 1);
    render();
    save();
  });

  document.getElementById('birthDate').addEventListener('input', event => {
    const digits = event.target.value.replace(/\D/g, '').slice(0, 8);
    event.target.value = digits.replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
    render(); save();
  });
  document.getElementById('phone').addEventListener('input', event => {
    const digits = event.target.value.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 0) formatted = '(' + digits.slice(0, 2) + (digits.length >= 2 ? ') ' : '');
    if (digits.length > 2) formatted += digits.slice(2, 7);
    if (digits.length > 7) formatted += '-' + digits.slice(7, 11);
    event.target.value = formatted;
    render(); save();
  });
  document.getElementById('uf').addEventListener('input', event => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  });
  ['zoom','posX','posY'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      render();
      save();
    });
  });

  document.getElementById('resetBtn').addEventListener('click', () => {
    if (isOwnerView || !confirm('Limpar todos os dados preenchidos neste dispositivo?')) return;
    fields.forEach(id => { const input = document.getElementById(id); if (input) input.value = ''; });
    allExperienceIds().forEach(id => { const input = document.getElementById(id); if (input) input.value = ''; });
    document.getElementById('coursesList').innerHTML = '';
    addCourse();
    photoData = '';
    photoImage = null;
    photoInput.value = '';
    photoControls.hidden = true;
    localStorage.removeItem(stateKey);
    render();
    saveState.textContent = 'Formulário limpo';
  });

  document.getElementById('sendResumeBtn').addEventListener('click', async () => {
    const data = collectData();
    if (!data.name) { alert('Preencha o nome completo antes de enviar.'); document.getElementById('name').focus(); return; }
    const hasExperience = allExperienceIds().some(id => String(data[id] || '').trim());
    if (!data.education || !data.courses || !hasExperience) {
      if (!confirm('Alguns campos de formação, cursos ou experiência estão vazios. Deseja continuar?')) return;
    }
    const overflow = pdfStatus.textContent.includes('Atenção:');
    if (overflow) { alert('O texto está maior que o espaço reservado no modelo. Reduza as informações indicadas antes de enviar.'); return; }
    const button = document.getElementById('sendResumeBtn');
    button.disabled = true;
    button.textContent = 'Preparando link...';
    pdfStatus.textContent = 'Criando o link do currículo...';
    try {
      const response = await fetch('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data })
      });
      const result = await response.json();
      if (!response.ok || !result.id) throw new Error(result.error || 'Não foi possível criar o link.');
      const shareUrl = `${location.origin}${location.pathname}?curriculo=${encodeURIComponent(result.id)}`;
      const message = encodeURIComponent(`Olá, Prime Tech! Finalizei meu currículo. Segue o link para visualizar: ${shareUrl}`);
      pdfStatus.textContent = 'Link criado. Abrindo o WhatsApp da Prime Tech...';
      location.href = `https://wa.me/5563992764658?text=${message}`;
    } catch (error) {
      pdfStatus.textContent = error.message || 'Erro ao enviar. Tente novamente.';
      button.disabled = false;
      button.textContent = 'Enviar currículo para a Prime Tech';
    }
  });

  document.getElementById('ownerEditBtn').addEventListener('click', async () => {
    if (!incomingId) return;
    const password = adminPassword || prompt('Digite a senha administrativa da Prime Tech:');
    if (!password) return;
    const button = document.getElementById('ownerEditBtn');
    button.disabled = true;
    try {
      const response = await fetch('/api/resumes?action=auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const result = await response.json();
      if (!response.ok || !result.authorized) throw new Error(result.error || 'Senha administrativa incorreta.');
      adminPassword = password;
      adminEditing = true;
      document.body.classList.add('owner-editing');
      document.getElementById('editorPanel').hidden = false;
      document.getElementById('ownerEditBtn').hidden = true;
      document.getElementById('ownerSaveBtn').hidden = false;
      document.getElementById('ownerCancelBtn').hidden = false;
      saveState.textContent = 'Modo de edição administrativa';
      pdfStatus.textContent = 'As alterações ainda não foram salvas.';
      document.getElementById('name').focus();
    } catch (error) {
      alert(error.message || 'Não foi possível liberar a edição.');
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('ownerCancelBtn').addEventListener('click', async () => {
    if (!confirm('Descartar as alterações feitas nesta edição?')) return;
    await loadIncoming();
    pdfStatus.textContent = 'Edição cancelada. Os dados salvos foram restaurados.';
  });

  document.getElementById('ownerSaveBtn').addEventListener('click', async () => {
    if (!adminEditing || !adminPassword || !incomingId) return;
    const button = document.getElementById('ownerSaveBtn');
    button.disabled = true;
    button.textContent = 'Salvando...';
    try {
      const response = await fetch(`/api/resumes?id=${encodeURIComponent(incomingId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminPassword}`
        },
        body: JSON.stringify({ data: collectData() })
      });
      const result = await response.json();
      if (!response.ok || !result.saved) throw new Error(result.error || 'Não foi possível salvar as alterações.');
      await loadIncoming();
      saveState.textContent = 'Currículo corrigido e salvo pela Prime Tech';
      pdfStatus.textContent = 'As correções foram salvas. Agora você pode baixar o PDF atualizado.';
    } catch (error) {
      alert(error.message || 'Falha ao salvar as alterações.');
    } finally {
      button.disabled = false;
      button.textContent = 'Salvar alterações';
    }
  });

  document.getElementById('ownerPdfBtn').addEventListener('click', async () => {
    const button = document.getElementById('ownerPdfBtn');
    button.disabled = true;
    button.textContent = 'Gerando PDF...';
    try {
      await makePdf();
      const deleteButton = document.getElementById('ownerDeleteBtn');
      if (deleteButton) deleteButton.hidden = false;
      pdfStatus.textContent = 'PDF gerado. Depois de conferir que ele foi baixado, finalize o atendimento para excluir os dados do servidor.';
    } catch (error) {
      alert(error.message || 'Não foi possível gerar o PDF.');
    } finally {
      button.disabled = false;
      button.textContent = 'Baixar currículo em PDF';
    }
  });

  document.getElementById('ownerDeleteBtn')?.addEventListener('click', async () => {
    if (!incomingId) return;
    if (!confirm('O PDF já foi baixado e conferido? Esta ação apagará definitivamente o currículo e a fotografia do servidor.')) return;
    const password = prompt('Digite a senha administrativa da Prime Tech para excluir este currículo:');
    if (!password) return;
    const button = document.getElementById('ownerDeleteBtn');
    button.disabled = true;
    try {
      const authResponse = await fetch('/api/resumes?action=auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const authResult = await authResponse.json();
      if (!authResponse.ok || !authResult.authorized) throw new Error(authResult.error || 'Senha administrativa incorreta.');
      const response = await fetch(`/api/resumes?id=${encodeURIComponent(incomingId)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${password}` }
      });
      const result = await response.json();
      if (!response.ok || !result.deleted) throw new Error(result.error || 'Não foi possível excluir o currículo.');
      document.getElementById('ownerBar').innerHTML = '<strong>Atendimento finalizado.</strong><span>O currículo e a fotografia foram excluídos do servidor. O PDF baixado permanece no seu dispositivo.</span>';
      document.getElementById('editorPanel').hidden = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      history.replaceState({}, '', location.pathname);
    } catch (error) {
      alert(error.message || 'Falha ao excluir o currículo.');
      button.disabled = false;
    }
  });

  async function start() {
    if (isOwnerView) {
      try {
        await loadIncoming();
      } catch (error) {
        document.body.classList.add('owner-view');
        document.getElementById('ownerBar').hidden = false;
        document.getElementById('ownerBar').textContent = error.message;
        document.getElementById('editorPanel').hidden = true;
      }
    } else {
      restore();
    }
    render();
  }

  start();
})();