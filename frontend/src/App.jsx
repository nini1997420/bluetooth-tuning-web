import { useEffect, useMemo, useRef, useState } from 'react';
import CameraPanel from './components/CameraPanel.jsx';
import ConnectionPanel from './components/ConnectionPanel.jsx';
import CustomButtonsPanel from './components/CustomButtonsPanel.jsx';
import LogPanel from './components/LogPanel.jsx';
import PidPanel from './components/PidPanel.jsx';
import PlotPanel from './components/PlotPanel.jsx';
import ProcessPanel from './components/ProcessPanel.jsx';
import RaspberryBackendPanel from './components/RaspberryBackendPanel.jsx';
import WebSerialPanel from './components/WebSerialPanel.jsx';
import { cameraStreamUrl, normalizeBaseUrl, raspberryApi, websocketUrl } from './api/raspberryApi.js';
import { consumeProtocolStream, parsePlotPacket } from './utils/protocol.js';
import { WebSerialConnection } from './utils/serial.js';
import { loadJson, saveJson } from './utils/storage.js';

const SETTINGS_KEY = 'raspberrypi_tuning_console_settings_v1';
const BUTTONS_KEY = 'raspberrypi_tuning_console_buttons_v1';
const MAX_LOGS = 1000;
const MAX_PLOT_ROWS = 5000;
const LOG_FILTERS = { TX: true, RX: true, ERROR: true, SYSTEM: true, WARN: true };
const DEFAULT_BUTTONS = [
  { name: '启动 PID', payload: '[pid,start]' },
  { name: '停止 PID', payload: '[pid,stop]' },
  { name: '急停', payload: '[key,emergency,down]' },
  { name: '获取参数', payload: '[pid,get]' },
];
const DEFAULT_SETTINGS = {
  connectionType: 'web-serial',
  webSerial: { baudrate: 115200, dataBits: 8, stopBits: 1, parity: 'none', flowControl: 'none' },
  backend: {
    baseUrl: typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8080',
    port: 'auto',
    baudrate: 115200,
    cameraMock: false,
  },
  channelNames: {
    CH1: 'target',
    CH2: 'current',
    CH3: 'error',
    CH4: 'pwm',
  },
  channelVisible: {},
  yAxisMode: 'auto',
  yMin: -100,
  yMax: 100,
};

function emptyProcessStatus() {
  return { running: false, pid: null, program_path: '', command: [], started_at: null, last_exit_code: null };
}

export default function App() {
  const stored = useMemo(() => loadJson(SETTINGS_KEY, DEFAULT_SETTINGS), []);
  const [connectionType, setConnectionType] = useState(stored.connectionType);
  const [webSerialSettings, setWebSerialSettings] = useState({ ...DEFAULT_SETTINGS.webSerial, ...stored.webSerial });
  const [backendSettings, setBackendSettings] = useState({ ...DEFAULT_SETTINGS.backend, ...stored.backend });
  const [connected, setConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('未连接');
  const [backendStatus, setBackendStatus] = useState('未检查');
  const [backendPorts, setBackendPorts] = useState([]);
  const [backendSerialStatus, setBackendSerialStatus] = useState({ open: false, port: null, baudrate: null, error: null });
  const [plotRows, setPlotRows] = useState([]);
  const [plotPaused, setPlotPaused] = useState(false);
  const [channelNames, setChannelNames] = useState({ ...DEFAULT_SETTINGS.channelNames, ...stored.channelNames });
  const [channelVisible, setChannelVisible] = useState(stored.channelVisible || {});
  const [yAxisMode, setYAxisMode] = useState(stored.yAxisMode || 'auto');
  const [yMin, setYMin] = useState(stored.yMin ?? -100);
  const [yMax, setYMax] = useState(stored.yMax ?? 100);
  const [invalidPackets, setInvalidPackets] = useState(0);
  const [buttons, setButtons] = useState(() => loadJson(BUTTONS_KEY, { items: DEFAULT_BUTTONS }).items || DEFAULT_BUTTONS);
  const [logs, setLogs] = useState([]);
  const [logFilters, setLogFilters] = useState(LOG_FILTERS);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('未加载');
  const [cameraUrl, setCameraUrl] = useState('');
  const [processStatus, setProcessStatus] = useState(emptyProcessStatus);
  const [processLogs, setProcessLogs] = useState([]);
  const [processBusy, setProcessBusy] = useState(false);
  const [processError, setProcessError] = useState('');

  const serialRef = useRef(null);
  const backendSocketRef = useRef(null);
  const protocolCarryRef = useRef('');
  const sequenceRef = useRef(0);
  const plotPausedRef = useRef(plotPaused);

  const addLog = (type, message) => {
    const safeType = LOG_FILTERS[type] === undefined ? 'SYSTEM' : type;
    const text = String(message ?? '').trim();
    if (!text) return;
    setLogs((current) => [...current, {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      timestamp: Date.now(),
      type: safeType,
      message: text,
    }].slice(-MAX_LOGS));
  };

  useEffect(() => {
    saveJson(SETTINGS_KEY, {
      connectionType,
      webSerial: webSerialSettings,
      backend: backendSettings,
      channelNames,
      channelVisible,
      yAxisMode,
      yMin,
      yMax,
    });
  }, [connectionType, webSerialSettings, backendSettings, channelNames, channelVisible, yAxisMode, yMin, yMax]);

  useEffect(() => saveJson(BUTTONS_KEY, { items: buttons }), [buttons]);
  useEffect(() => { plotPausedRef.current = plotPaused; }, [plotPaused]);

  const processIncomingText = (text) => {
    const result = consumeProtocolStream(text, protocolCarryRef.current);
    protocolCarryRef.current = result.rest;
    if (result.text.trim()) addLog('RX', result.text.trim());
    result.errors.forEach((error) => {
      setInvalidPackets((count) => count + 1);
      addLog('ERROR', error);
    });
    result.packets.forEach((packet) => {
      addLog('RX', packet.raw);
      let values = null;
      try {
        values = parsePlotPacket(packet, 10);
      } catch (error) {
        setInvalidPackets((count) => count + 1);
        addLog('ERROR', error.message);
        return;
      }
      if (!values || plotPausedRef.current) return;
      sequenceRef.current += 1;
      const row = {
        timestamp: new Date().toISOString(),
        sequence: sequenceRef.current,
      };
      values.forEach((value, index) => { row[`CH${index + 1}`] = value; });
      setPlotRows((current) => [...current, row].slice(-MAX_PLOT_ROWS));
    });
  };

  const disconnectWebSerial = async () => {
    await serialRef.current?.close();
    serialRef.current = null;
  };

  const disconnectBackend = async () => {
    const socket = backendSocketRef.current;
    backendSocketRef.current = null;
    socket?.close();
    try {
      await raspberryApi.serialClose(backendSettings.baseUrl);
    } catch (error) {
      addLog('WARN', `关闭树莓派串口失败：${error.message}`);
    }
    setBackendSerialStatus({ open: false, port: null, baudrate: null, error: null });
  };

  const disconnect = async () => {
    try {
      if (connectionType === 'web-serial') await disconnectWebSerial();
      else await disconnectBackend();
    } finally {
      setConnected(false);
      setConnectionStatus('未连接');
      protocolCarryRef.current = '';
      addLog('SYSTEM', '连接已断开');
    }
  };

  const connectWebSerial = async () => {
    try {
      const client = new WebSerialConnection({
        onData: (bytes) => processIncomingText(new TextDecoder().decode(bytes)),
        onDisconnect: () => {
          setConnected(false);
          setConnectionStatus('Web Serial 已断开');
          addLog('WARN', 'Web Serial 已断开');
        },
        onError: (error) => addLog('ERROR', `Web Serial 读取失败：${error.message}`),
      });
      await client.open(webSerialSettings);
      serialRef.current = client;
      setConnected(true);
      setConnectionStatus(`Web Serial ${webSerialSettings.baudrate}bps`);
      addLog('SYSTEM', `Web Serial 已连接：${webSerialSettings.baudrate}bps`);
    } catch (error) {
      setConnectionStatus('连接失败');
      addLog('ERROR', `Web Serial 连接失败：${error.message}`);
    }
  };

  const checkBackend = async () => {
    try {
      const baseUrl = normalizeBaseUrl(backendSettings.baseUrl);
      const [health, ports] = await Promise.all([
        raspberryApi.health(baseUrl),
        raspberryApi.serialPorts(baseUrl),
      ]);
      setBackendStatus(health.ok ? '后端在线' : '后端异常');
      setBackendPorts(ports.ports || []);
      addLog('SYSTEM', `Raspberry Pi 后端在线：${baseUrl}`);
    } catch (error) {
      setBackendStatus('后端不可用');
      addLog('ERROR', `Raspberry Pi 后端检查失败：${error.message}`);
    }
  };

  const connectBackend = async () => {
    try {
      const baseUrl = normalizeBaseUrl(backendSettings.baseUrl);
      await raspberryApi.health(baseUrl);
      const opened = await raspberryApi.serialOpen(baseUrl, backendSettings.port, backendSettings.baudrate);
      setBackendSerialStatus(opened.serial || {});
      const socket = new WebSocket(websocketUrl(baseUrl));
      socket.binaryType = 'arraybuffer';
      backendSocketRef.current = socket;
      socket.onopen = () => {
        setConnected(true);
        setConnectionStatus('Raspberry Pi WebSocket 已连接');
        setBackendStatus('后端在线');
        addLog('SYSTEM', `Raspberry Pi WebSocket 已连接：${baseUrl}`);
      };
      socket.onmessage = async (event) => {
        if (typeof event.data !== 'string') {
          const bytes = event.data instanceof Blob ? new Uint8Array(await event.data.arrayBuffer()) : new Uint8Array(event.data);
          processIncomingText(new TextDecoder().decode(bytes));
          return;
        }
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'rx') processIncomingText(message.text || '');
          else if (message.type === 'error') addLog('ERROR', message.message || '树莓派串口错误');
          else if (message.type === 'status' || message.type === 'serial_status') {
            if (message.type === 'serial_status') setBackendSerialStatus(message);
            addLog('SYSTEM', message.message || `串口状态：${message.open ? '已打开' : '已关闭'}`);
          }
        } catch {
          processIncomingText(event.data);
        }
      };
      socket.onerror = () => addLog('ERROR', 'Raspberry Pi WebSocket 连接错误');
      socket.onclose = () => {
        backendSocketRef.current = null;
        setConnected(false);
        setConnectionStatus('Raspberry Pi WebSocket 已断开');
        addLog('WARN', 'Raspberry Pi WebSocket 已断开');
      };
    } catch (error) {
      setConnectionStatus('连接失败');
      setBackendStatus('后端连接失败');
      addLog('ERROR', `Raspberry Pi 连接失败：${error.message}`);
    }
  };

  const sendRaw = async (payload, appendNewline = false) => {
    const text = `${String(payload)}${appendNewline ? '\r\n' : ''}`;
    if (!connected) {
      addLog('WARN', `未连接，无法发送：${payload}`);
      return false;
    }
    try {
      if (connectionType === 'web-serial') await serialRef.current?.write(text);
      else {
        const socket = backendSocketRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('Raspberry Pi WebSocket 尚未连接');
        socket.send(text);
      }
      addLog('TX', String(payload));
      return true;
    } catch (error) {
      addLog('ERROR', `发送失败：${error.message}`);
      return false;
    }
  };

  const startCamera = async () => {
    try {
      await raspberryApi.cameraStatus(backendSettings.baseUrl, backendSettings.cameraMock);
      setCameraUrl(cameraStreamUrl(backendSettings.baseUrl, backendSettings.cameraMock));
      setCameraActive(true);
      setCameraStatus('画面加载中');
    } catch (error) {
      setCameraActive(false);
      setCameraStatus('摄像头不可用');
      addLog('ERROR', `摄像头不可用：${error.message}`);
    }
  };

  const processAction = async (action) => {
    setProcessBusy(true);
    setProcessError('');
    try {
      const method = {
        start: raspberryApi.processStart,
        stop: raspberryApi.processStop,
        restart: raspberryApi.processRestart,
      }[action];
      const payload = await method(backendSettings.baseUrl);
      setProcessStatus(payload.process || emptyProcessStatus());
      addLog('SYSTEM', `视觉程序${action === 'start' ? '启动' : action === 'stop' ? '停止' : '重启'}成功`);
    } catch (error) {
      setProcessError(error.message);
      addLog('ERROR', `视觉程序操作失败：${error.message}`);
    } finally {
      setProcessBusy(false);
    }
  };

  const refreshProcess = async (includeLogs = false) => {
    setProcessBusy(true);
    try {
      const payload = includeLogs
        ? await raspberryApi.processLogs(backendSettings.baseUrl, 100)
        : await raspberryApi.processStatus(backendSettings.baseUrl);
      setProcessStatus(payload.process || emptyProcessStatus());
      if (includeLogs) setProcessLogs(payload.logs?.lines || []);
      setProcessError('');
    } catch (error) {
      setProcessError(error.message);
      addLog('ERROR', `读取视觉程序状态失败：${error.message}`);
    } finally {
      setProcessBusy(false);
    }
  };

  const backendMode = connectionType === 'raspberrypi-backend';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <span className="eyebrow">Raspberry Pi Tuning Console</span>
          <h1>树莓派一体化调试控制台</h1>
          <p>电脑 Web Serial 直连调试，或通过局域网统一管理树莓派串口、摄像头与视觉程序。</p>
        </div>
        <div className="header-stats">
          <span>连接：<b>{connected ? '在线' : '离线'}</b></span>
          <span>异常包：<b>{invalidPackets}</b></span>
          <span>曲线点：<b>{plotRows.length}</b></span>
        </div>
      </header>

      <main>
        <ConnectionPanel
          connectionType={connectionType}
          onConnectionTypeChange={setConnectionType}
          connected={connected}
          status={connectionStatus}
          onDisconnect={disconnect}
        />
        <div className="two-columns">
          <div className="stack">
            <WebSerialPanel
              active={connectionType === 'web-serial'}
              connected={connected}
              settings={webSerialSettings}
              onSettingsChange={setWebSerialSettings}
              onConnect={connectWebSerial}
              onDisconnect={disconnect}
              onSendRaw={(payload) => sendRaw(payload)}
            />
            <RaspberryBackendPanel
              active={backendMode}
              connected={connected}
              baseUrl={backendSettings.baseUrl}
              onBaseUrlChange={(baseUrl) => setBackendSettings((current) => ({ ...current, baseUrl }))}
              ports={backendPorts}
              selectedPort={backendSettings.port}
              onSelectedPortChange={(port) => setBackendSettings((current) => ({ ...current, port }))}
              baudrate={backendSettings.baudrate}
              onBaudrateChange={(baudrate) => setBackendSettings((current) => ({ ...current, baudrate }))}
              backendStatus={backendStatus}
              serialStatus={backendSerialStatus}
              onCheck={checkBackend}
              onConnect={connectBackend}
              onDisconnect={disconnect}
              onSendRaw={(payload) => sendRaw(payload)}
            />
            <PidPanel connected={connected} onSend={(payload) => sendRaw(payload, true)} />
            <CustomButtonsPanel buttons={buttons} connected={connected} onChange={setButtons} onSend={(payload) => sendRaw(payload, true)} />
          </div>
          <div className="stack">
            <CameraPanel
              enabled={backendMode}
              active={cameraActive}
              status={cameraStatus}
              streamUrl={cameraUrl}
              mock={backendSettings.cameraMock}
              onMockChange={(cameraMock) => setBackendSettings((current) => ({ ...current, cameraMock }))}
              onStart={startCamera}
              onStop={() => { setCameraActive(false); setCameraUrl(''); setCameraStatus('已停止'); }}
              onLoad={() => setCameraStatus(backendSettings.cameraMock ? 'Mock 在线' : '摄像头在线')}
              onError={() => { setCameraActive(false); setCameraStatus('视频流中断'); addLog('ERROR', '摄像头视频流中断'); }}
            />
            <ProcessPanel
              enabled={backendMode}
              status={processStatus}
              logs={processLogs}
              busy={processBusy}
              error={processError}
              onStart={() => processAction('start')}
              onStop={() => processAction('stop')}
              onRestart={() => processAction('restart')}
              onRefresh={() => refreshProcess(false)}
              onLogs={() => refreshProcess(true)}
            />
          </div>
        </div>
        <PlotPanel
          rows={plotRows}
          paused={plotPaused}
          onPausedChange={setPlotPaused}
          onClear={() => { setPlotRows([]); sequenceRef.current = 0; addLog('SYSTEM', '曲线已清空'); }}
          channelNames={channelNames}
          onChannelNamesChange={setChannelNames}
          channelVisible={channelVisible}
          onChannelVisibleChange={setChannelVisible}
          yAxisMode={yAxisMode}
          onYAxisModeChange={setYAxisMode}
          yMin={yMin}
          yMax={yMax}
          onYRangeChange={(min, max) => { setYMin(min); setYMax(max); }}
          onLog={addLog}
        />
        <LogPanel
          logs={logs}
          filters={logFilters}
          onFiltersChange={setLogFilters}
          onClear={() => setLogs([])}
          onCopy={() => navigator.clipboard.writeText(logs.map((entry) => `${new Date(entry.timestamp).toLocaleTimeString()} [${entry.type}] ${entry.message}`).join('\n'))
            .then(() => addLog('SYSTEM', '日志已复制'))
            .catch((error) => addLog('ERROR', `复制日志失败：${error.message}`))}
        />
      </main>
    </div>
  );
}
