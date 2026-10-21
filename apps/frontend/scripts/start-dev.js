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

async function start() {
  // Allocate up to 8GB of memory to prevent Node.js heap exhaustion during bundling
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --max-old-space-size=8192`.trim();

  // Detect custom port if passed, otherwise default to 8081
  const userArgs = process.argv.slice(2);
  const portArgIndex = userArgs.indexOf('--port') !== -1 ? userArgs.indexOf('--port') : userArgs.indexOf('-p');
  const targetPort = portArgIndex !== -1 && userArgs[portArgIndex + 1] ? parseInt(userArgs[portArgIndex + 1], 10) : 8081;

  // Build clean argument list, guaranteeing --port is always explicit so it never drifts to 8082
  const args = userArgs.length > 0 ? userArgs : ['--dev-client', '--port', String(targetPort)];

  console.log(`\n==================================================`);

  // 1. Aggressively kill any stale or dead process on the port and verify it is released
  await ensurePortIsFree(targetPort);

  // 2. Auto-detect active Wi-Fi IP
  const localIp = getLocalIp();
  process.env.REACT_NATIVE_PACKAGER_HOSTNAME = localIp;
  console.log(`🚀 [FitSense] Dynamic IP detected: ${localIp}`);

  // 3. Auto reverse port if Android USB device is connected
  try {
    const adbOut = execSync('adb devices', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const lines = adbOut.trim().split('\n').slice(1);
    const hasDevice = lines.some(l => l.includes('\tdevice'));
    const isTunnel = args.includes('--tunnel');
    if (hasDevice && !isTunnel) {
      execSync(`adb reverse tcp:${targetPort} tcp:${targetPort}`, { stdio: 'ignore' });
      process.env.REACT_NATIVE_PACKAGER_HOSTNAME = 'localhost';
      console.log(`📱 [FitSense] USB Android device connected. Port ${targetPort} reversed to localhost!`);
    } else if (isTunnel) {
      console.log(`🚇 [FitSense] Running in Tunnel mode`);
    } else {
      console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
    }
  } catch (e) {
    console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
  }
  console.log(`==================================================\n`);

  // 4. Launch Expo directly in-process so it stays alive permanently
  const expoCli = require.resolve('expo/bin/cli');
  process.argv = [process.argv[0], expoCli, 'start', ...args];
  require(expoCli);
}

start();
