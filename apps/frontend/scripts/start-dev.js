const os = require('os');
const { spawn, execSync } = require('child_process');

function getLocalIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      const isIPv4 = addr.family === 'IPv4' || addr.family === 4;
      if (isIPv4 && !addr.internal) {
        // Exclude 169.254.x.x link-local APIPA addresses
        if (addr.address.startsWith('169.254.')) continue;
        candidates.push({ name, address: addr.address });
      }
    }
  }

  // Prioritize active Wi-Fi / Wireless / WLAN / Ethernet interfaces
  const preferred = candidates.find(c =>
    /wi-?fi|wireless|wlan|ethernet|eth|en\d/i.test(c.name)
  );

  return preferred ? preferred.address : (candidates[0]?.address || 'localhost');
}

function freePort(port) {
  try {
    let killedCount = 0;
    if (process.platform === 'win32') {
      const netstat = execSync(`netstat -ano`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const lines = netstat.trim().split('\n');
      const pids = new Set();
      const portRegex = new RegExp(`:${port}\\s+`);

      for (const line of lines) {
        const trimmed = line.trim();
        // Match ANY socket state (LISTENING, ESTABLISHED, CLOSE_WAIT) on the target port
        if (portRegex.test(trimmed)) {
          const parts = trimmed.split(/\s+/);
          const pid = parts[parts.length - 1];
          if (pid && pid !== '0' && pid !== String(process.pid)) {
            pids.add(pid);
          }
        }
      }

      for (const pid of pids) {
        try {
          // /F = Force, /T = Kill process tree (including all child node/worker processes)
          execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
          console.log(`🧹 [FitSense] Auto-killed stale/dead process (PID ${pid}) on port ${port}!`);
          killedCount++;
        } catch (e) {}
      }
    } else {
      try {
        execSync(`lsof -ti tcp:${port} | xargs -r kill -9`, { stdio: 'ignore' });
        console.log(`🧹 [FitSense] Port ${port} freed!`);
        killedCount++;
      } catch (e) {}
    }
    return killedCount > 0;
  } catch (err) {
    return false;
  }
}

async function ensurePortIsFree(port, maxAttempts = 5) {
  for (let i = 0; i < maxAttempts; i++) {
    const killed = freePort(port);
    if (!killed && i > 0) {
      break;
    }
    await new Promise(r => setTimeout(r, 600)); // allow OS socket release
  }
}

function patchExpoRouterNavigationContext() {
  try {
    const fs = require('fs');
    const path = require('path');
    const targetFile = path.resolve(__dirname, '../node_modules/expo-router/build/react-navigation/core/NavigationStateContext.js');
    if (fs.existsSync(targetFile)) {
      let content = fs.readFileSync(targetFile, 'utf8');
      if (content.includes('get getKey()')) {
        content = content.replace(
          /exports\.NavigationStateContext = React\.createContext\(\{[\s\S]*?\}\);/,
          `exports.NavigationStateContext = React.createContext({
    isDefault: true,
    getKey: () => undefined,
    setKey: () => {},
    getState: () => undefined,
    setState: () => {},
    getIsInitial: () => false,
});`
        );
        fs.writeFileSync(targetFile, content, 'utf8');
        console.log('✅ [FitSense] Auto-patched expo-router NavigationStateContext for crash-free navigation!');
      }
    }
    const unhandledFile = path.resolve(__dirname, '../node_modules/expo-router/build/react-navigation/native/UnhandledLinkingContext.js');
    if (fs.existsSync(unhandledFile)) {
      let uContent = fs.readFileSync(unhandledFile, 'utf8');
      if (uContent.includes('get lastUnhandledLink()')) {
        uContent = uContent.replace(
          /exports\.UnhandledLinkingContext = React\.createContext\(\{[\s\S]*?\}\);/,
          `exports.UnhandledLinkingContext = React.createContext({
    lastUnhandledLink: undefined,
    setLastUnhandledLink: () => {},
});`
        );
        fs.writeFileSync(unhandledFile, uContent, 'utf8');
        console.log('✅ [FitSense] Auto-patched expo-router UnhandledLinkingContext for crash-free navigation!');
      }
    }
  } catch (err) {}
}

function sanitizeExpoSettings() {
  try {
    const fs = require('fs');
    const path = require('path');
    const settingsPath = path.resolve(__dirname, '../.expo/settings.json');
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      if (data.urlRandomness && data.urlRandomness.includes('_')) {
        data.urlRandomness = data.urlRandomness.replace(/_/g, '-').toLowerCase();
        fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2), 'utf8');
        console.log('✅ [FitSense] Sanitized .expo/settings.json urlRandomness (removed illegal underscores for Android)!');
      }
    }
  } catch (e) {}
}

async function start() {
  patchExpoRouterNavigationContext();
  sanitizeExpoSettings();
  // Allocate up to 8GB of memory to prevent Node.js heap exhaustion during bundling
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --max-old-space-size=8192`.trim();

  // Detect custom port if passed, otherwise default to 8081
  const userArgs = process.argv.slice(2);
  const portArgIndex = userArgs.indexOf('--port') !== -1 ? userArgs.indexOf('--port') : userArgs.indexOf('-p');
  const targetPort = portArgIndex !== -1 && userArgs[portArgIndex + 1] ? parseInt(userArgs[portArgIndex + 1], 10) : 8081;

  // Build clean argument list, ensuring essential flags are preserved and custom flags are translated
  const filteredArgs = userArgs.filter(a => a !== '--wifi');
  if (userArgs.includes('--wifi') && !filteredArgs.includes('--lan')) {
    filteredArgs.push('--lan');
  }
  // Default to LAN mode unless tunnel or localhost is explicitly requested
  if (!filteredArgs.includes('--tunnel') && !filteredArgs.includes('--lan') && !filteredArgs.includes('--localhost')) {
    filteredArgs.push('--lan');
  }
  if (!filteredArgs.includes('--port') && !filteredArgs.includes('-p')) {
    filteredArgs.push('--port', String(targetPort));
  }
  if (!filteredArgs.includes('--dev-client') && !filteredArgs.includes('--go') && !filteredArgs.includes('--web')) {
    filteredArgs.push('--dev-client');
  }
  if (!filteredArgs.includes('-c') && !filteredArgs.includes('--clear')) {
    filteredArgs.push('-c');
  }
  const args = filteredArgs;

  console.log(`\n==================================================`);

  // 1. Aggressively kill any stale or dead process on the port and verify it is released
  await ensurePortIsFree(targetPort);

  // 2. Auto-detect active Wi-Fi IP
  const localIp = getLocalIp();
  const isTunnel = args.includes('--tunnel');
  process.env.REACT_NATIVE_PACKAGER_HOSTNAME = localIp;
  console.log(`🚀 [FitSense] Dynamic IP detected: ${localIp}`);

  // 3. Setup USB reverse if device connected, WITHOUT blocking Wi-Fi / Tunnel
  try {
    const adbOut = execSync('adb devices', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const lines = adbOut.trim().split('\n').slice(1);
    const hasDevice = lines.some(l => l.includes('\tdevice'));
    if (hasDevice) {
      execSync(`adb reverse tcp:${targetPort} tcp:${targetPort}`, { stdio: 'ignore' });
      console.log(`📱 [FitSense] USB Android device connected. Reverse port ${targetPort} active!`);
    }
    if (isTunnel) {
      console.log(`🚇 [FitSense] Running in Tunnel mode (bypasses Piso Wi-Fi router isolation)`);
    } else {
      console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
      console.log(`📲 [FitSense] Dev Client URL: exp+frontend://expo-development-client/?url=http%3A%2F%2F${localIp}%3A${targetPort}`);
    }
  } catch (e) {
    if (isTunnel) {
      console.log(`🚇 [FitSense] Running in Tunnel mode (bypasses Piso Wi-Fi router isolation)`);
    } else {
      console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
      console.log(`📲 [FitSense] Dev Client URL: exp+frontend://expo-development-client/?url=http%3A%2F%2F${localIp}%3A${targetPort}`);
    }
  }
  console.log(`==================================================\n`);

  // 4. Prevent pipe EOF (\u0004 / Ctrl+D) from terminating Metro in captured pipes
  const origOn = process.stdin.on;
  process.stdin.on = function (event, listener) {
    if (event === 'data') {
      const wrapped = (chunk) => {
        if (chunk) {
          const str = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
          if (str === '\u0004' || str === '\x04') return;
        }
        return listener(chunk);
      };
      return origOn.call(this, event, wrapped);
    }
    return origOn.apply(this, arguments);
  };

  // 5. Launch Expo directly in-process so it stays alive permanently
  const expoCli = require.resolve('expo/bin/cli');
  process.argv = [process.argv[0], expoCli, 'start', ...args];
  require(expoCli);
}

start();
