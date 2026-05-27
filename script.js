const notesKey = 'winnies-notes';
let notes = [];
let editingIndex = null;

function loadNotes() {
  const saved = localStorage.getItem(notesKey);
  notes = saved ? JSON.parse(saved) : [];
  renderNotes();
}

function saveNotes() {
  localStorage.setItem(notesKey, JSON.stringify(notes));
}

function resetNoteForm() {
  document.getElementById('noteTitle').value = '';
  document.getElementById('noteBody').value = '';
  const imageInput = document.getElementById('noteImage');
  if (imageInput) {
    imageInput.value = '';
  }
  const preview = document.getElementById('imagePreview');
  if (preview) {
    preview.innerHTML = '';
  }
  editingIndex = null;
  document.querySelector('.save-note-button').textContent = 'Save note';
  document.getElementById('cancelEditButton').classList.add('hidden');
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function resizeImage(file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width, height } = img;
      const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      // use JPEG to keep size down; fall back to PNG if original is png and has transparency
      let mime = 'image/jpeg';
      const lowered = file.type.toLowerCase();
      if (lowered === 'image/png' || lowered === 'image/webp') mime = 'image/png';
      try {
        const dataUrl = canvas.toDataURL(mime, quality);
        resolve(dataUrl);
      } catch (err) {
        // fallback
        resolve(canvas.toDataURL());
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function handleImagePreview() {
  const preview = document.getElementById('imagePreview');
  const files = Array.from(document.getElementById('noteImage').files || []);
  preview.innerHTML = '';
  files.forEach(file => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.onload = () => URL.revokeObjectURL(img.src);
    preview.appendChild(img);
  });
}

function renderNotes() {
  const notesList = document.getElementById('notesList');
  notesList.innerHTML = '';

  if (!notes.length) {
    notesList.innerHTML = '<p class="empty-note-msg">No notes yet. Add one to start your notebook.</p>';
    return;
  }

  notes.slice().reverse().forEach((note, index) => {
    const noteIndex = notes.length - 1 - index;
    const card = document.createElement('div');
    card.className = 'note-card';

    const title = document.createElement('h3');
    title.textContent = note.title || 'Untitled note';

    const body = document.createElement('p');
    body.textContent = note.body || '';

    const meta = document.createElement('div');
    meta.className = 'note-meta';
    meta.textContent = new Date(note.created).toLocaleString();

    if (note.images && note.images.length) {
      const imageBlock = document.createElement('div');
      imageBlock.className = 'note-images';
      note.images.forEach(image => {
        const img = document.createElement('img');
        img.src = image;
        imageBlock.appendChild(img);
      });
      card.appendChild(imageBlock);
    }

    const actions = document.createElement('div');
    actions.className = 'note-actions';

    const editButton = document.createElement('button');
    editButton.textContent = 'Edit';
    editButton.onclick = () => startEditNote(noteIndex);

    const downloadButton = document.createElement('button');
    downloadButton.textContent = 'Download';
    downloadButton.onclick = () => downloadNoteAsPDF(noteIndex);

    const deleteButton = document.createElement('button');
    deleteButton.textContent = 'Delete';
    deleteButton.onclick = () => deleteNote(noteIndex);

    actions.appendChild(editButton);
    actions.appendChild(downloadButton);
    actions.appendChild(deleteButton);

    card.appendChild(title);
    card.appendChild(body);
    card.appendChild(meta);
    card.appendChild(actions);
    notesList.appendChild(card);
  });
}

function openNotebook() {
  if (editingIndex === null) {
    resetNoteForm();
  }
  const overlay = document.getElementById('notepadOverlay');
  overlay.classList.remove('hidden');
  overlay.style.display = 'flex';
}

function closeNotebook() {
  const overlay = document.getElementById('notepadOverlay');
  overlay.classList.add('hidden');
  overlay.style.display = 'none';
  resetNoteForm();
}

async function saveNote() {
  const titleInput = document.getElementById('noteTitle');
  const bodyInput = document.getElementById('noteBody');
  const title = titleInput.value.trim();
  const body = bodyInput.value.trim();
  const imageInput = document.getElementById('noteImage');
  const files = Array.from(imageInput.files || []);

  if (!title && !body) {
    alert('Please enter a title or some note text before saving.');
    return;
  }

  const images = files.length ? await Promise.all(files.map(f => resizeImage(f, 900, 900, 0.8))) : [];

  if (editingIndex !== null) {
    notes[editingIndex].title = title;
    notes[editingIndex].body = body;
    notes[editingIndex].updated = new Date().toISOString();
    if (images.length) {
      notes[editingIndex].images = images;
    }
  } else {
    notes.push({
      id: Date.now(),
      title,
      body,
      created: new Date().toISOString(),
      images,
    });
  }

  saveNotes();
  renderNotes();
  resetNoteForm();
}

function downloadNoteAsPDF(index) {
  const note = notes[index];
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();
  const title = note.title || 'Untitled note';
  const body = note.body || '';
  const lines = pdf.splitTextToSize(body, 170);

  pdf.setFontSize(18);
  pdf.text(title, 14, 22);
  pdf.setFontSize(12);
  pdf.text(lines, 14, 38);
  pdf.save(`${title.replace(/[^a-z0-9_-]/gi, '_').slice(0, 50)}.pdf`);
}

function startEditNote(index) {
  const note = notes[index];
  document.getElementById('noteTitle').value = note.title;
  document.getElementById('noteBody').value = note.body;
  editingIndex = index;
  document.querySelector('.save-note-button').textContent = 'Update note';
  document.getElementById('cancelEditButton').classList.remove('hidden');
  openNotebook();
}

function cancelEdit() {
  resetNoteForm();
}

function deleteNote(index) {
  notes.splice(index, 1);
  saveNotes();
  renderNotes();
}

function deleteGalleryItem(id) {
  gallery = gallery.filter(item => item.id !== id);
  saveGallery();
  renderGallery();
  if (viewerState.albumItems.some(item => item.id === id)) {
    closeViewer();
  }
}

// --- Gallery storage and UI ---
const galleryKey = 'winnies-gallery';
let gallery = []; // array of {id,type,dataUrl,name,created,album}
let viewerState = { albumItems: [], index: 0 };

function loadGallery() {
  const saved = localStorage.getItem(galleryKey);
  gallery = saved ? JSON.parse(saved) : [];
  renderGallery();
}

function saveGallery() {
  localStorage.setItem(galleryKey, JSON.stringify(gallery));
}

function getAlbumNameForFile(file) {
  // simple album by date
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

async function handleUploadInput(e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  for (const file of files) {
    try {
      if (file.type.startsWith('image/')) {
        const dataUrl = await resizeImage(file, 1200, 1200, 0.8);
        gallery.push({ id: Date.now() + Math.random(), type: 'image', dataUrl, name: file.name, created: new Date().toISOString(), album: getAlbumNameForFile(file) });
      } else if (file.type.startsWith('video/')) {
        // attempt to store video as data URL (may be large)
        const dataUrl = await fileToDataUrl(file);
        gallery.push({ id: Date.now() + Math.random(), type: 'video', dataUrl, name: file.name, created: new Date().toISOString(), album: getAlbumNameForFile(file) });
      } else {
        // skip unsupported
        continue;
      }
    } catch (err) {
      console.error('Upload failed', err);
      alert('Failed to process file: ' + file.name);
    }
  }
  saveGallery();
  renderGallery();
  // clear input
  e.target.value = '';
}

function renderGallery() {
  const container = document.getElementById('gallery');
  if (!container) return;
  container.innerHTML = '';
  if (!gallery.length) {
    container.innerHTML = '<p class="empty-note-msg">No photos yet — use Upload to add images or videos.</p>';
    return;
  }
  // group by album
  const groups = {};
  for (const item of gallery) {
    const key = item.album || 'default';
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  Object.keys(groups).sort().reverse().forEach(album => {
    const section = document.createElement('div');
    section.className = 'album';
    const header = document.createElement('div');
    header.className = 'album-header';
    header.textContent = album + ' (' + groups[album].length + ')';
    section.appendChild(header);
    const grid = document.createElement('div');
    grid.className = 'album-grid';
    groups[album].forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'thumb-card';
      const img = document.createElement('img');
      img.className = 'thumb';
      img.alt = item.name || '';
      img.src = item.type === 'image' ? item.dataUrl : item.dataUrl;
      img.onclick = () => openViewer(groups[album], idx);
      const deleteButton = document.createElement('button');
      deleteButton.className = 'thumb-delete';
      deleteButton.type = 'button';
      deleteButton.title = 'Delete image';
      deleteButton.textContent = '✕';
      deleteButton.onclick = (event) => {
        event.stopPropagation();
        deleteGalleryItem(item.id);
      };
      card.appendChild(img);
      card.appendChild(deleteButton);
      grid.appendChild(card);
    });
    section.appendChild(grid);
    container.appendChild(section);
  });
}

function openViewer(items, idx) {
  viewerState.albumItems = items;
  viewerState.index = idx;
  const overlay = document.getElementById('viewerOverlay');
  const content = document.getElementById('viewerContent');
  overlay.classList.remove('hidden');
  overlay.style.display = 'flex';
  showViewerItem();
}

function closeViewer() {
  const overlay = document.getElementById('viewerOverlay');
  overlay.classList.add('hidden');
  overlay.style.display = 'none';
  const content = document.getElementById('viewerContent');
  content.innerHTML = '';
}

function showViewerItem() {
  const content = document.getElementById('viewerContent');
  content.innerHTML = '';
  const item = viewerState.albumItems[viewerState.index];
  if (!item) return;
  if (item.type === 'image') {
    const img = document.createElement('img');
    img.className = 'viewer-media';
    img.src = item.dataUrl;
    content.appendChild(img);
  } else if (item.type === 'video') {
    const vid = document.createElement('video');
    vid.className = 'viewer-media';
    vid.controls = true;
    vid.src = item.dataUrl;
    content.appendChild(vid);
  }
}

function viewerNext() {
  viewerState.index = (viewerState.index + 1) % viewerState.albumItems.length;
  showViewerItem();
}

function viewerPrev() {
  viewerState.index = (viewerState.index - 1 + viewerState.albumItems.length) % viewerState.albumItems.length;
  showViewerItem();
}

function viewerDownload() {
  const item = viewerState.albumItems[viewerState.index];
  if (!item) return;
  const a = document.createElement('a');
  a.href = item.dataUrl;
  a.download = item.name || 'media';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

document.addEventListener('DOMContentLoaded', () => {
  loadNotes();
  loadGallery();
  const upload = document.getElementById('upload');
  if (upload) upload.addEventListener('change', handleUploadInput);
  document.getElementById('viewerClose').addEventListener('click', closeViewer);
  document.getElementById('viewerNext').addEventListener('click', viewerNext);
  document.getElementById('viewerPrev').addEventListener('click', viewerPrev);
  document.getElementById('viewerDownload').addEventListener('click', viewerDownload);
  document.getElementById('viewerDelete').addEventListener('click', () => {
    const item = viewerState.albumItems[viewerState.index];
    if (item) deleteGalleryItem(item.id);
  });
});