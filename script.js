document.addEventListener('DOMContentLoaded', function () {
  const SHEET_ID = '1hLK365cp0Cx91_AJHuneHcQljXfLBwFy1flLgT4UbLs';
  const SHEET_GID = '0';

  let songs = [];
  let tags = [];
  let activeTag = null;
  let query = '';
  let sheetTimeout = null;

  const palette = [
    ['#ee78ad', '#fff0f7'], ['#e98fbc', '#fff3f9'], ['#f2a3c8', '#fff2f8'],
    ['#db78aa', '#fdf0f7'], ['#f09bbb', '#fff5f9'], ['#cf85b6', '#faeff7'],
    ['#ea8fb3', '#fff2f7'], ['#dd91bd', '#fff3fa'], ['#f0a6ce', '#fff4fa'],
    ['#d972a5', '#fdf0f6'], ['#f3aec9', '#fff6fa'], ['#df93af', '#fff2f6']
  ];

  function cell(row, index) {
    const value = row && row.c ? row.c[index] : null;
    return value ? String(value.f ?? value.v ?? '').trim() : '';
  }

  function parseTags(text) {
    return String(text || '')
      .replace(/[｜|／\/;；、，\n\r]/g, ',')
      .split(',')
      .map(function (tag) { return tag.trim(); })
      .filter(function (tag) {
        return tag && tag !== '-' && tag !== '—' && tag !== '標籤';
      });
  }

  function applySiteSettings(rows) {
    const settings = {};

    rows.forEach(function (row) {
      const key = cell(row, 7);   // H 欄：設定名稱
      const value = cell(row, 8); // I 欄：設定內容
      if (key && value) settings[key] = value;
    });

    const title = settings['網站標題'] || 'Viviの歌單';
    const subtitle = settings['網站小標題'] || '';
    const modalTitle = settings['抽歌視窗標題'] || settings['彈窗標題'] || 'Vivi推薦';
    const closeText = settings['關閉按鈕文字'] || settings['關閉按鈕'] || '謝謝支持';
    
    const siteTitle = document.getElementById('siteTitle');
    const siteSubtitle = document.getElementById('siteSubtitle');
    const modalTitleEl = document.getElementById('modalTitle');
    const closeModal = document.getElementById('closeModal');

    if (siteTitle) siteTitle.textContent = title;
    if (siteSubtitle) siteSubtitle.textContent = subtitle;
    if (modalTitleEl) modalTitleEl.textContent = modalTitle;
    if (closeModal) closeModal.textContent = closeText;
    document.title = title;
  }

  function loadSheet() {
    const status = document.getElementById('status');
    if (status) status.textContent = '';

    const oldScript = document.getElementById('sheetJsonp');
    if (oldScript) oldScript.remove();

    const callbackName = 'playlistSheetCallback_' + Date.now();
    const url =
      'https://docs.google.com/spreadsheets/d/' + SHEET_ID +
      '/gviz/tq?gid=' + SHEET_GID +
      '&headers=0&tqx=out:json;responseHandler:' + callbackName +
      '&t=' + Date.now();

    window[callbackName] = function (response) {
      clearTimeout(sheetTimeout);

      try {
        const rows = response && response.table && response.table.rows
          ? response.table.rows
          : [];

        applySiteSettings(rows);

        const loadedSongs = [];
        const masterTags = [];

        rows.forEach(function (row) {
          const title = cell(row, 0);       // A 欄：歌名
          const artist = cell(row, 1);      // B 欄：歌手
          const category = cell(row, 2);    // C 欄：分類
          const link = cell(row, 3);        // D 欄：歌曲連結（可空）
          const masterTagCell = cell(row, 5); // F 欄：上方標籤

          parseTags(masterTagCell).forEach(function (tag) {
            masterTags.push(tag);
          });

          const looksLikeHeader = ['歌名', '歌曲', '曲名', 'title'].includes(title.toLowerCase());

          if (title && !looksLikeHeader) {
            loadedSongs.push({
              title: title,
              artist: artist || '未填歌手',
              category: category || '未分類',
              link: /^https?:\/\//i.test(link) ? link : ''
            });
          }
        });

        songs = loadedSongs;

        if (masterTags.length) {
          tags = Array.from(new Set(masterTags));
        } else {
          const fromSongs = [];
          songs.forEach(function (song) {
            parseTags(song.category).forEach(function (tag) {
              fromSongs.push(tag);
            });
          });
          tags = Array.from(new Set(fromSongs));
        }

        if (status) status.textContent = '';
        renderTags();
        renderSongs();
      } catch (error) {
        console.error(error);
        showSheetError('試算表格式解析失敗，請確認 A欄歌名、B欄歌手、C欄分類、F欄標籤、H/I欄網站設定。');
      } finally {
        delete window[callbackName];
        const script = document.getElementById('sheetJsonp');
        if (script) script.remove();
      }
    };

    const script = document.createElement('script');
    script.id = 'sheetJsonp';
    script.src = url;
    script.onerror = function () {
      clearTimeout(sheetTimeout);
      showSheetError('讀取不到試算表，請確認共用權限是「知道連結的任何人可檢視」。');
      delete window[callbackName];
    };

    document.body.appendChild(script);

    sheetTimeout = setTimeout(function () {
      showSheetError('讀取試算表逾時，請重新整理頁面或確認試算表權限。');
      window[callbackName] = function () {};
      const old = document.getElementById('sheetJsonp');
      if (old) old.remove();
    }, 12000);
  }

  function showSheetError(message) {
    songs = [];
    tags = [];
    const status = document.getElementById('status');
    if (status) status.textContent = message;
    renderTags();
    renderSongs();
  }

  function renderTags() {
    const box = document.getElementById('tags');
    if (!box) return;

    box.innerHTML = '';

    tags.forEach(function (tag, index) {
      const colors = palette[index % palette.length];
      const button = document.createElement('button');
      button.className = 'tag' + (activeTag === tag ? ' active' : '');
      button.textContent = tag;
      button.style.setProperty('--tag', colors[0]);
      button.style.setProperty('--tagLight', colors[1]);

      button.onclick = function () {
        activeTag = activeTag === tag ? null : tag;
        renderTags();
        renderSongs();
      };

      box.appendChild(button);
    });
  }

  function matchSong(song) {
    const normalizedQuery = query.trim().toLowerCase();
    const categories = parseTags(song.category);
    const searchableText = (song.title + ' ' + song.artist + ' ' + song.category).toLowerCase();

    const tagMatches =
      !activeTag ||
      categories.includes(activeTag) ||
      song.artist === activeTag ||
      song.category.includes(activeTag);

    return tagMatches && (!normalizedQuery || searchableText.includes(normalizedQuery));
  }

  function renderSongs() {
    const grid = document.getElementById('grid');
    const empty = document.getElementById('empty');
    const count = document.getElementById('count');
    if (!grid) return;

    grid.innerHTML = '';
    const list = songs.filter(matchSong);

    if (count) count.textContent = '共 ' + list.length + ' 首 / 全部 ' + songs.length + ' 首';
    if (empty) empty.style.display = list.length ? 'none' : 'block';

    list.forEach(function (song) {
      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.title = song.title;

      const title = document.createElement('h3');
      title.className = 'song';
      title.textContent = song.title;

      const artist = document.createElement('div');
      artist.className = 'artist';
      artist.textContent = song.artist;

      const category = document.createElement('span');
      category.className = 'cat';
      category.textContent = parseTags(song.category).join(' ') || '未分類';

      const copy = document.createElement('button');
      copy.className = 'copy';
      copy.type = 'button';
      copy.textContent = '複製';

      copy.onclick = async function () {
        const text = song.title + ' - ' + song.artist;
        try {
          await navigator.clipboard.writeText(text);
        } catch (error) {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.style.position = 'fixed';
          textarea.style.left = '-9999px';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          textarea.remove();
        }

        copy.textContent = '✓ 已複製';
        copy.classList.add('done');
        setTimeout(function () {
          copy.textContent = '複製';
          copy.classList.remove('done');
        }, 1300);
      };

      card.appendChild(title);
      card.appendChild(artist);
      card.appendChild(category);
      card.appendChild(copy);

      if (song.link) {
        card.addEventListener('dblclick', function () {
          window.open(song.link, '_blank', 'noopener,noreferrer');
        });
        card.title = '雙擊開啟歌曲連結';
      }

      grid.appendChild(card);
    });
  }

  function bindEvents() {
    const search = document.getElementById('search');
    const randomBtn = document.getElementById('randomBtn');
    const closeModal = document.getElementById('closeModal');
    const modal = document.getElementById('modal');

    if (search) {
      search.addEventListener('input', function (event) {
        query = event.target.value;
        renderSongs();
      });
    }

    if (randomBtn) {
      randomBtn.onclick = function (event) {
        event.preventDefault();
        const list = songs.filter(matchSong);
        if (!list.length) return;

        const song = list[Math.floor(Math.random() * list.length)];
        const pickSong = document.getElementById('pickSong');
        const pickArtist = document.getElementById('pickArtist');

        if (pickSong) pickSong.textContent = song.title;
        if (pickArtist) {
          pickArtist.textContent = song.artist + '｜' + (parseTags(song.category).join(' ') || '未分類');
        }
        if (modal) {
          modal.classList.add('show');
          modal.setAttribute('aria-hidden', 'false');
        }
      };
    }

    if (closeModal && modal) {
      closeModal.onclick = function () {
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
      };
    }

    if (modal) {
      modal.onclick = function (event) {
        if (event.target.id === 'modal') {
          event.currentTarget.classList.remove('show');
          event.currentTarget.setAttribute('aria-hidden', 'true');
        }
      };
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modal && modal.classList.contains('show')) {
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
      }
    });
  }

  function createFloats() {
    const symbols = ['♡', '୨୧', '✧', '♪', '♫', '❀', '⋆', '✦'];
    const tones = ['#e765a0', '#f08fba', '#d77caf', '#efabc7', '#c980b6'];
    const layer = document.getElementById('floatLayer');
    if (!layer) return;

    layer.innerHTML = '';

    for (let index = 0; index < 28; index += 1) {
      const element = document.createElement('span');
      element.className = 'float';
      element.textContent = symbols[index % symbols.length];
      element.style.setProperty('--left', Math.random() * 100 + '%');
      element.style.setProperty('--dur', 14 + Math.random() * 17 + 's');
      element.style.setProperty('--delay', -Math.random() * 24 + 's');
      element.style.setProperty('--sway', (Math.random() * 110 - 55) + 'px');
      element.style.setProperty('--size', (15 + Math.random() * 16) + 'px');
      element.style.setProperty('--alpha', (0.22 + Math.random() * 0.28).toFixed(2));
      element.style.setProperty('--tone', tones[index % tones.length]);
      layer.appendChild(element);
    }
  }

  bindEvents();
  createFloats();
  loadSheet();
});
