const { app, BrowserWindow, ipcMain, Tray, Menu, Notification, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

let mainWindow, tray;

// สร้าง window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    icon: path.join(__dirname, 'assets/icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

 // กำหนดเส้นทางไฟล์สำหรับ icon และ index.html ให้ถูกต้องในทุกโหมด
  const isPackaged = app.isPackaged;
  const basePath = isPackaged ? process.resourcesPath : __dirname;
  
  let indexPath = path.join(basePath, 'index.html');
  let iconPath = path.join(basePath, 'assets', 'icon.ico');

  // ถ้าเป็นโหมด Build, ให้ระบุเส้นทาง app.asar
  if (isPackaged) {
    indexPath = path.join(basePath, 'app.asar', 'index.html');
    iconPath = path.join(basePath, 'app.asar', 'assets', 'icon.ico');
  }

  // Load icon
  try {
    if (fs.existsSync(iconPath)) {
      mainWindow.setIcon(iconPath);
    } else {
      console.error('Icon file not found at:', iconPath);
    }
  } catch (error) {
    console.error('Failed to set icon:', error.message);
  }

  // Load index.html
  if (fs.existsSync(indexPath)) {
    mainWindow.loadFile(indexPath)
    .then(() => {
        // เปิด DevTools สำหรับโหมดพัฒนา
        if (!isPackaged) {
          mainWindow.webContents.openDevTools();
        }
      })
      .catch(err => {
        dialog.showErrorBox('File Load Error', `Failed to load index.html: ${err.message}`);
      });
  } else {
    dialog.showErrorBox('Error', `Could not find index.html at: ${indexPath}`);
    return;
  }

  createTray();
}

// System Tray (Lab 8.3 หัวใจหลัก)
function createTray() {
  const isPackaged = app.isPackaged;
  const basePath = isPackaged ? process.resourcesPath : __dirname;
  
  let iconPath = path.join(basePath, 'assets', 'icon.svg');

  if (isPackaged) {
    iconPath = path.join(basePath, 'app.asar', 'assets', 'icon.svg');
  }

  try {
    if (fs.existsSync(iconPath)) {
      tray = new Tray(iconPath);
    } else {
      console.error('Icon file not found for tray.');
      return;
    }
  } catch (error) {
    console.error('Failed to create tray:', error.message);
    return;
  }

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show', click: () => mainWindow.show() },
    { label: 'Hide', click: () => mainWindow.hide() },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => mainWindow.show());
}

// IPC Handlers (Lab 8.2 หัวใจหลัก)
ipcMain.handle('get-agents', async () => {
  // จำลองข้อมูล agents
  return [
    { id: 1, name: 'John Smith', status: 'available' },
    { id: 2, name: 'Jane Doe', status: 'busy' },
    { id: 3, name: 'Mike Johnson', status: 'offline' }
  ];
});

ipcMain.handle('update-agent-status', async (event, agentId, status) => {
  // แจ้งเตือน (Lab 8.3)
  new Notification({
    title: 'Status Updated',
    body: `Agent ${agentId} is now ${status}`,
    icon: path.join(__dirname, 'build/16x16.ico')
  }).show();
  
  return { success: true };
});

// File Export (Lab 8.3 หัวใจหลัก)
ipcMain.handle('export-data', async (event, data) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'agents-export.csv',
    filters: [{ name: 'CSV Files', extensions: ['csv'] }]
  });
  
  if (!result.canceled) {
    // แปลงเป็น CSV
    const csv = data.map(agent => `${agent.name},${agent.status}`).join('\n');
    fs.writeFileSync(result.filePath, `Name,Status\n${csv}`);
    return { success: true, path: result.filePath };
  }
  
  return { success: false };
});

// API Call (Lab 8.4 หัวใจหลัก)
ipcMain.handle('api-call', async (event, url) => {
  try {
    const fetch = require('node-fetch');
    const response = await fetch(url);
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

app.whenReady().then(async () => {
  createWindow();

  // Auto-updater setup (เฉพาะ production)
  if (app.isPackaged) {
    autoUpdater.checkForUpdatesAndNotify();

    autoUpdater.on('update-available', () => {
      console.log('Update available');
    });

    autoUpdater.on('update-downloaded', () => {
      console.log('Update downloaded');
      autoUpdater.quitAndInstall();
    });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});