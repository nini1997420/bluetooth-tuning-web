export class WebSerialConnection {
  constructor({ onData, onDisconnect, onError }) {
    this.onData = onData;
    this.onDisconnect = onDisconnect;
    this.onError = onError;
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.reading = false;
  }

  static supported() {
    return Boolean(navigator.serial);
  }

  async open(settings) {
    if (!WebSerialConnection.supported()) {
      throw new Error('当前浏览器不支持 Web Serial，请使用桌面版 Chrome 或 Edge');
    }
    this.port = await navigator.serial.requestPort();
    await this.port.open({
      baudRate: Number(settings.baudrate) || 115200,
      dataBits: Number(settings.dataBits) || 8,
      stopBits: Number(settings.stopBits) || 1,
      parity: settings.parity || 'none',
      flowControl: settings.flowControl || 'none',
    });
    this.writer = this.port.writable.getWriter();
    this.reading = true;
    this.readLoop();
  }

  async readLoop() {
    try {
      while (this.port?.readable && this.reading) {
        this.reader = this.port.readable.getReader();
        try {
          while (this.reading) {
            const { value, done } = await this.reader.read();
            if (done) break;
            if (value?.length) this.onData?.(value);
          }
        } finally {
          this.reader.releaseLock();
          this.reader = null;
        }
      }
    } catch (error) {
      if (this.reading) this.onError?.(error);
    } finally {
      if (this.reading) this.onDisconnect?.();
    }
  }

  async write(data) {
    if (!this.writer) throw new Error('Web Serial 尚未连接');
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    await this.writer.write(bytes);
  }

  async close() {
    this.reading = false;
    try {
      await this.reader?.cancel();
    } catch {
      // Reader may already be closed.
    }
    try {
      this.writer?.releaseLock();
      this.writer = null;
      await this.port?.close();
    } finally {
      this.port = null;
    }
  }
}
