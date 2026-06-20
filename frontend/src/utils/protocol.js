export function splitPacketContent(content) {
  const parts = [];
  let buffer = '';
  let escaped = false;
  for (const char of String(content || '')) {
    if (escaped) {
      buffer += char;
      escaped = false;
    } else if (char === '\\') {
      escaped = true;
    } else if (char === ',') {
      parts.push(buffer.trim());
      buffer = '';
    } else {
      buffer += char;
    }
  }
  if (escaped) buffer += '\\';
  parts.push(buffer.trim());
  return parts;
}

export function makePacket(parts) {
  return `[${parts.map((value) => String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')).join(',')}]`;
}

export function consumeProtocolStream(chunk, carry = '', maxCarry = 8192) {
  const data = `${carry || ''}${chunk || ''}`;
  const packets = [];
  const textParts = [];
  const errors = [];
  let textBuffer = '';
  let packetBuffer = '';
  let inPacket = false;
  let escaped = false;

  const flushText = () => {
    if (textBuffer) {
      textParts.push(textBuffer);
      textBuffer = '';
    }
  };

  for (const char of data) {
    if (!inPacket) {
      if (char === '[') {
        flushText();
        inPacket = true;
        packetBuffer = '';
        escaped = false;
      } else {
        textBuffer += char;
      }
      continue;
    }

    if (escaped) {
      packetBuffer += `\\${char}`;
      escaped = false;
    } else if (char === '\\') {
      escaped = true;
    } else if (char === ']') {
      packets.push({
        raw: `[${packetBuffer}]`,
        parts: splitPacketContent(packetBuffer),
      });
      inPacket = false;
      packetBuffer = '';
    } else if (char === '[') {
      errors.push(`损坏的数据包：[${packetBuffer}`);
      packetBuffer = '';
      escaped = false;
    } else {
      packetBuffer += char;
    }
  }
  flushText();

  let rest = inPacket ? `[${packetBuffer}${escaped ? '\\' : ''}` : '';
  if (rest.length > maxCarry) {
    errors.push('协议缓存超过限制，已丢弃不完整数据包');
    rest = '';
  }
  return { packets, text: textParts.join(''), errors, rest };
}

export function parsePlotPacket(packet, maxChannels = 10) {
  const command = String(packet.parts?.[0] || '').toLowerCase();
  if (command !== 'plot' && command !== 'p') return null;
  const fields = packet.parts.slice(1);
  if (!fields.length || fields.length > maxChannels) {
    throw new Error(`plot 通道数量必须为 1-${maxChannels}`);
  }
  const values = fields.map(Number);
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error(`plot 包含非数值字段：${packet.raw}`);
  }
  return values;
}
