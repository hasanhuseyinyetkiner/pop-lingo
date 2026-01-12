const { app, BrowserWindow, globalShortcut, clipboard, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const https = require('https');
const http = require('http');

// google-translate-api-x
const translate = require('google-translate-api-x');

let mainWindow = null;
let popupWindow = null;
let tray = null;
let isEnabled = true;
let selectionWatcher = null;
let lastSelection = '';
let translationCache = new Map(); // Önbellek

// Ayarlar - TransHover gibi 1ms gecikme!
let settings = {
  sourceLang: 'en',
  targetLang: 'tr',
  shortcut: 'Alt+T',
  autoHide: false,  // Varsayılan: otomatik kapanma YOK
  autoHideDelay: 8000,
  hoverMode: true,
  hoverDelay: 1  // TransHover gibi 1ms!
};

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 500,
    height: 550,
    show: false,
    frame: true,
    resizable: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  mainWindow.loadFile('index.html');
  
  // Pencere kapatılınca tray'e küçült, arka planda çalışmaya devam et
  mainWindow.on('close', (e) => { 
    e.preventDefault(); 
    mainWindow.hide();
    if (tray) {
      tray.displayBalloon({
        title: 'pop-lingo',
        content: 'Uygulama arka planda çalışmaya devam ediyor. Sistem tepsisinden erişebilirsiniz.'
      });
    }
  });
}

function createPopupWindow() {
  popupWindow = new BrowserWindow({
    width: 400,
    height: 200,
    minWidth: 350,
    minHeight: 150,
    maxWidth: 500,
    maxHeight: 600,
    show: false,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: true,  // Focusable yapıldı - kapatma butonu çalışır
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  popupWindow.loadFile('popup.html');
  
  // Popup dışına tıklayınca focus'u kaybetsin ama kapanmasın
  popupWindow.on('blur', () => {
    // Focus kaybedildiğinde bir şey yapma, kullanıcı manuel kapatacak
  });
}

// Popup boyutunu içeriğe göre ayarla
ipcMain.on('resize-popup', (e, { width, height }) => {
  if (popupWindow) {
    const newWidth = Math.min(Math.max(width, 350), 500);
    const newHeight = Math.min(Math.max(height, 150), 600);
    popupWindow.setSize(newWidth, newHeight);
  }
});

function createTray() {
  const trayIcon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAA7AAAAOwBeShxvQAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAKQSURBVFiFvZdNSFRRFMf/5743M+OMOjPOOI5jZuZHkYsWQRARQYu2tWrRokVBq1q0aBG0qkXQIoIWEQS1aBEEEUGLCIIgIggigiBaRNAiCIogKCiiRWRpznvn/Fv0ZpwZ33yA/uHA5d577vnfc+8994qq/gPwB8BVAH8B/FFV9YeijN+qqt+r6h9FUb6rqv6qqt8VVf2lqqpQKBS+0aqqfisWi99oo9H4WigUvhcKhW+03mi8KxQK3wuFwldarzdeFQqF74VC4Sut1+svc7ncd1oul3P073/v/qD1Wq2Wy+VyNJfL5ej/vHz5A63X6/VcLpem+Xw+R//+/PkbWq/VarlcLk3z+TzN5XI0k8nQp0+f0vHx8TTNZrM0k8nQdDpN02k3zeVyaZpOu+nDhw9pKpWiqVSKptNpmk6naTqdpslkko6NjdFEIkETiQRNp900lUrRZDJJk8kkTafTNJlM0nQ6TVOJBE0mkzSdTtNkMkmTySRNuN00mUzSRCJBE4kETSaTNJlM0mQySeOJBE0kkjSRSNJEIkmTySRNJFyaTCZpIpGg8UScJhJJmkgkaTwep/FEnMbjcRqPx2k8HqfxeJzG43EaizlpPB6n8XicxuNxGovFaDQWo7F4nMbicRqLxWgsFqOxWIxGozEaiyVoLJag0WiMRqMxGo3GaCQao7FYgsZiCRqJRGkkGqORSJRGojEaiURpNJag0WiCRqIJGo0maDSaoJFohEYiURqJRGkkEqXhcJSGw1EaCkdpOBylkUiEhsNRGg5HaTgcpaFQlIbDERoORWg4HKGhUITGElEai8VoKBShoVCYhkJhGgpFaCwWpaFQhIZCYRoKhWk4HKbhcJiGQuHfaDAYDv0LPnz8Hw/d0nQAAAAASUVORK5CYII=');
  tray = new Tray(trayIcon.resize({ width: 22, height: 22 }));
  updateTrayMenu();
  tray.on('click', () => mainWindow.show());
}

function updateTrayMenu() {
  const menu = Menu.buildFromTemplate([
    { label: isEnabled ? '✓ Çeviri Aktif' : '✗ Pasif', click: () => { isEnabled = !isEnabled; updateTrayMenu(); } },
    { label: settings.hoverMode ? '✓ Hover Modu' : '✗ Hover Modu', click: () => { 
      settings.hoverMode = !settings.hoverMode; 
      settings.hoverMode ? startSelectionWatcher() : stopSelectionWatcher();
      updateTrayMenu(); 
    }},
    { type: 'separator' },
    { label: '⚙️ Ayarlar', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: '🚪 Çıkış', click: () => { stopSelectionWatcher(); app.exit(); }}
  ]);
  tray.setToolTip('pop-lingo - Metin seç veya Alt+T');
  tray.setContextMenu(menu);
}

// Seçili metin al - hızlı timeout
function getSelectedText() {
  return new Promise((resolve) => {
    exec('xclip -selection primary -o 2>/dev/null', { timeout: 100 }, (err, stdout) => {
      if (err) {
        exec('xsel --primary --output 2>/dev/null', { timeout: 100 }, (err2, stdout2) => {
          resolve(err2 ? '' : stdout2.trim());
        });
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

// Free Dictionary API - kelime detayları için
async function getDictionaryData(word) {
  return new Promise((resolve) => {
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`;
    
    https.get(url, { timeout: 3000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (Array.isArray(json) && json.length > 0) {
            resolve(json[0]);
          } else {
            resolve(null);
          }
        } catch (e) {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

// Ana çeviri fonksiyonu
async function translateText(text) {
  if (!text || text.trim().length === 0) {
    return { error: 'Metin seçilmedi' };
  }

  text = text.trim();
  
  // Önbellekte var mı?
  const cacheKey = `${text.toLowerCase()}_${settings.sourceLang}_${settings.targetLang}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  try {
    const isWord = text.split(/\s+/).length <= 3; // Tek kelime veya kısa ifade mi?
    
    // Paralel istekler
    const [translateResult, dictData] = await Promise.all([
      translate(text, { 
        from: settings.sourceLang, 
        to: settings.targetLang, 
        forceBatch: true,
        autoCorrect: true
      }),
      isWord ? getDictionaryData(text.split(/\s+/)[0]) : Promise.resolve(null)
    ]);

    // Alternatif çevirileri al
    let alternatives = [];
    try {
      // Google Translate'in raw response'undan alternatifleri çıkar
      if (translateResult.raw) {
        // raw[1] genellikle alternatifleri içerir
        const rawAlts = translateResult.raw?.[1];
        if (Array.isArray(rawAlts)) {
          rawAlts.forEach(group => {
            if (Array.isArray(group) && group[0] && Array.isArray(group[2])) {
              const partOfSpeech = group[0]; // isim, fiil, sıfat vs.
              group[2].forEach(item => {
                if (Array.isArray(item) && item[0]) {
                  alternatives.push({
                    word: item[0],
                    pos: partOfSpeech,
                    frequency: item[3] || 0 // Kullanım sıklığı
                  });
                }
              });
            }
          });
        }
      }
    } catch (e) {
      // Alternatif çıkarma başarısız olursa devam et
    }

    const result = {
      original: text,
      translated: translateResult.text,
      from: translateResult.from?.language?.iso || settings.sourceLang,
      to: settings.targetLang,
      pronunciation: translateResult.pronunciation || null,
      isWord: isWord,
      dictionary: null,
      alternatives: alternatives.slice(0, 10) // En fazla 10 alternatif
    };

    // Sözlük verileri - daha detaylı gramer bilgileri
    if (dictData) {
      result.dictionary = {
        word: dictData.word,
        phonetic: dictData.phonetic || dictData.phonetics?.[0]?.text || '',
        audio: dictData.phonetics?.find(p => p.audio)?.audio || null,
        meanings: dictData.meanings?.slice(0, 5).map(m => ({
          partOfSpeech: m.partOfSpeech,
          definitions: m.definitions?.slice(0, 4).map(d => ({
            definition: d.definition,
            example: d.example || null,
            synonyms: d.synonyms?.slice(0, 5) || [],
            antonyms: d.antonyms?.slice(0, 3) || []
          })) || [],
          synonyms: m.synonyms?.slice(0, 8) || [],
          antonyms: m.antonyms?.slice(0, 5) || []
        })) || [],
        origin: dictData.origin || null
      };
    }

    // Önbelleğe ekle
    translationCache.set(cacheKey, result);
    
    // Önbellek boyutunu sınırla
    if (translationCache.size > 500) {
      const firstKey = translationCache.keys().next().value;
      translationCache.delete(firstKey);
    }

    return result;
  } catch (error) {
    console.error('Çeviri hatası:', error.message);
    return { error: 'Çeviri yapılamadı' };
  }
}

// Popup göster
let isPinned = false;
let autoHideTimeout = null;
let justClosed = false;
let justClosedTimeout = null;

async function showTranslation(text = null) {
  if (!isEnabled) return;
  
  // Eğer popup yeni kapatıldıysa kısa süre bekle
  if (justClosed) return;

  if (!text) text = await getSelectedText();
  if (!text || text.trim().length === 0) return;
  if (text === lastSelection && popupWindow.isVisible()) return;
  
  lastSelection = text;
  
  // Hemen loading göster
  popupWindow.webContents.send('show-loading', text);
  
  const cursorPos = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursorPos);
  
  let x = cursorPos.x + 15;
  let y = cursorPos.y + 15;
  
  if (x + 500 > display.bounds.x + display.bounds.width) x = cursorPos.x - 515;
  if (y + 600 > display.bounds.y + display.bounds.height) y = cursorPos.y - 615;

  popupWindow.setPosition(Math.max(0, x), Math.max(0, y));
  popupWindow.showInactive();

  // Çeviri yap
  const result = await translateText(text);
  popupWindow.webContents.send('show-translation', result);

  // Otomatik kapanma - sadece pin'li değilse
  if (autoHideTimeout) clearTimeout(autoHideTimeout);
  if (settings.autoHide && !isPinned) {
    autoHideTimeout = setTimeout(() => {
      if (popupWindow?.isVisible() && !isPinned) popupWindow.hide();
    }, settings.autoHideDelay);
  }
}

// Selection watcher
let watcherTimeout = null;
let lastRawSelection = '';
let selectionStableCount = 0;

function startSelectionWatcher() {
  if (selectionWatcher) return;
  console.log('🖱️ Hover modu aktif');
  
  selectionWatcher = setInterval(async () => {
    if (!isEnabled || !settings.hoverMode) return;
    
    try {
      const text = await getSelectedText();
      if (!text || text.trim().length < 2) {
        lastRawSelection = '';
        selectionStableCount = 0;
        return;
      }
      
      // Seçim değiştiyse sayacı sıfırla
      if (text !== lastRawSelection) {
        lastRawSelection = text;
        selectionStableCount = 0;
        return;
      }
      
      // Seçim aynıysa sayacı artır
      selectionStableCount++;
      
      // Seçim 3 kontrol boyunca stabil kaldıysa (150ms) çevir
      // Bu sayede yarım seçimler engellenir
      if (selectionStableCount < 3) return;
      
      // Zaten çevrilmişse atla
      if (text === lastSelection) return;
      
      // Türkçe karakter kontrolü - Türkçe metin varsa atla
      if (/[ğüşıöçĞÜŞİÖÇ]/.test(text)) return;
      
      // Sadece İngilizce harfler, sayılar ve temel noktalama işaretleri kabul et
      // Türkçe veya diğer dillerin özel karakterleri varsa atla
      if (!/^[a-zA-Z0-9\s\.,;:!?'"()\-\[\]{}\/\\@#$%^&*+=<>]+$/.test(text)) return;
      
      // En az bir İngilizce harf içermeli
      if (!/[a-zA-Z]/.test(text)) return;
      
      // Çok uzun metinleri sınırla (performans için)
      if (text.length > 500) return;
      
      if (watcherTimeout) clearTimeout(watcherTimeout);
      
      // Seçim stabilize olduktan sonra çevir
      watcherTimeout = setTimeout(() => {
        showTranslation(text);
      }, settings.hoverDelay);
      
    } catch (e) {}
  }, 50);  // 50ms interval
}

function stopSelectionWatcher() {
  if (selectionWatcher) { clearInterval(selectionWatcher); selectionWatcher = null; }
  if (watcherTimeout) { clearTimeout(watcherTimeout); watcherTimeout = null; }
}

function registerShortcut() {
  globalShortcut.unregisterAll();
  globalShortcut.register(settings.shortcut, () => {
    lastSelection = '';
    showTranslation();
  });
}

// IPC
ipcMain.handle('get-settings', () => settings);
ipcMain.handle('save-settings', (e, s) => {
  const oldHover = settings.hoverMode;
  settings = { ...settings, ...s };
  registerShortcut();
  updateTrayMenu();
  if (oldHover !== settings.hoverMode) {
    settings.hoverMode ? startSelectionWatcher() : stopSelectionWatcher();
  }
  return settings;
});
ipcMain.handle('translate', async (e, text) => translateText(text));
ipcMain.on('hide-popup', () => { 
  popupWindow.hide(); 
  // lastSelection = '';  <-- Bunu sildik, böylece aynı metin seçiliyken tekrar açılmaz
  isPinned = false;
  
  // Popup kapatıldığında 1 saniye yeni popup açılmasını engelle
  justClosed = true;
  if (justClosedTimeout) clearTimeout(justClosedTimeout);
  justClosedTimeout = setTimeout(() => {
    justClosed = false;
  }, 1000);
});
ipcMain.on('toggle-pin', (e, pinned) => {
  isPinned = pinned;
  if (autoHideTimeout) clearTimeout(autoHideTimeout);
});

// Linux autostart için
const fs = require('fs');
const os = require('os');

function setupAutostart() {
  const autostartDir = path.join(os.homedir(), '.config', 'autostart');
  const desktopFile = path.join(autostartDir, 'translatorr.desktop');
  
  // Autostart klasörü yoksa oluştur
  if (!fs.existsSync(autostartDir)) {
    fs.mkdirSync(autostartDir, { recursive: true });
  }
  
  // Desktop entry oluştur
  const appPath = process.execPath;
  const desktopContent = `[Desktop Entry]
Type=Application
Name=Translatorr
Comment=Sistem genelinde hover çeviri uygulaması
Exec=${appPath}
Icon=translatorr
Terminal=false
Categories=Utility;
StartupNotify=false
X-GNOME-Autostart-enabled=true
Hidden=false
`;
  
  try {
    fs.writeFileSync(desktopFile, desktopContent);
    console.log('✓ Autostart etkinleştirildi');
  } catch (e) {
    console.log('⚠ Autostart ayarlanamadı:', e.message);
  }
}

// App ready
app.whenReady().then(() => {
  createMainWindow();
  createPopupWindow();
  createTray();
  registerShortcut();
  if (settings.hoverMode) startSelectionWatcher();
  
  // Otomatik başlatmayı ayarla
  setupAutostart();

  console.log('═══════════════════════════════════════');
  console.log('  🌐 pop-lingo v2.0 - TransHover Stili');
  console.log('═══════════════════════════════════════');
  console.log('  📝 EN → TR | ⌨️', settings.shortcut);
  console.log('  🖱️ Hover:', settings.hoverMode ? 'Aktif' : 'Pasif');
  console.log('  ✨ Sözlük + Gramer + Örnekler + Eş Anlamlılar');
  console.log('  🔄 Arka planda sürekli çalışır');
  console.log('═══════════════════════════════════════');
});

// Tüm pencereler kapansa bile arka planda çalışmaya devam et
app.on('window-all-closed', (e) => e.preventDefault());
app.on('will-quit', () => { globalShortcut.unregisterAll(); stopSelectionWatcher(); });
app.on('before-quit', () => { stopSelectionWatcher(); app.exit(); });
