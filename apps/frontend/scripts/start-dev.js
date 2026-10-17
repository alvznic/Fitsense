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
    if (process.platform === 'win32') {
      const netstat = execSync(`netstat -ano`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const lines = netstat.trim().split('\n');
      const pids = new Set();
      for (const line of lines) {
        const trimmed = line.trim();
        // Match LISTENING entries for the port (e.g., :8081 )
        if (trimmed.includes(`:${port}`) && trimmed.includes('LISTENING')) {
          const parts = trimmed.split(/\s+/);
          const pid = parts[parts.length - 1];
          if (pid && pid !== '0' && pid !== String(process.pid)) {
            pids.add(pid);
          }
        }
      }
      for (const pid of pids) {
        try {
          execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
          console.log(`🧹 [FitSense] Port ${port} was in use by stale process (PID ${pid}). Auto-killed!`);
        } catch (e) {}
      }
      return pids.size > 0;
    } else {
      try {
        execSync(`lsof -ti tcp:${port} | xargs -r kill -9`, { stdio: 'ignore' });
        console.log(`🧹 [FitSense] Port ${port} freed!`);
        return true;
      } catch (e) {
        return false;
      }
    }
  } catch (err) {
    return false;
  }
}

async function start() {
  // Allocate up to 8GB of memory to prevent Node.js heap exhaustion during bundling
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --max-old-space-size=8192`.trim();

  const userArgs = process.argv.slice(2);
  const args = userArgs.length > 0 ? userArgs : ['--dev-client'];

  // Detect custom port if passed, otherwise default to 8081
  const portArgIndex = args.indexOf('--port') !== -1 ? args.indexOf('--port') : args.indexOf('-p');
  const targetPort = portArgIndex !== -1 && args[portArgIndex + 1] ? parseInt(args[portArgIndex + 1], 10) : 8081;

  console.log(`\n==================================================`);

  // 1. Auto-kill any stale background process using the port
  const wasKilled = freePort(targetPort);
  if (wasKilled) {
    await new Promise(r => setTimeout(r, 800)); // allow OS socket release
  }

  // 2. Auto-detect active Wi-Fi IP
  const localIp = getLocalIp();
  process.env.REACT_NATIVE_PACKAGER_HOSTNAME = localIp;
  console.log(`🚀 [FitSense] Dynamic IP detected: ${localIp}`);

  // 3. Auto reverse port if Android USB device is connected
  try {
    const adbOut = execSync('adb devices', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const lines = adbOut.trim().split('\n').slice(1);
    const hasDevice = lines.some(l => l.includes('\tdevice'));
    if (hasDevice) {
      execSync(`adb reverse tcp:${targetPort} tcp:${targetPort}`, { stdio: 'ignore' });
      console.log(`📱 [FitSense] USB Android device connected. Port ${targetPort} reversed!`);
    } else {
      console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
    }
  } catch (e) {
    console.log(`📡 [FitSense] Running in Wi-Fi mode (${localIp}:${targetPort})`);
  }
  console.log(`==================================================\n`);

  // 4. Launch Expo
  const isWin = process.platform === 'win32';
  const npxCmd = isWin ? 'npx.cmd' : 'npx';

  const child = spawn(npxCmd, ['expo', 'start', ...args], {
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

start();
