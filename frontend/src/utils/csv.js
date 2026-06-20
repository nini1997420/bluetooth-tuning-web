export function exportPlotCsv(rows, channelNames, onEmpty) {
  if (!rows.length) {
    onEmpty?.('当前没有曲线数据，未导出 CSV');
    return false;
  }
  const channels = Array.from({ length: 10 }, (_, index) => `CH${index + 1}`);
  const headers = [
    'timestamp',
    'sequence',
    ...channels.map((channel) => `${channel} (${channelNames[channel] || channel})`),
  ];
  const lines = [
    headers,
    ...rows.map((row) => [
      row.timestamp,
      row.sequence,
      ...channels.map((channel) => row[channel] ?? ''),
    ]),
  ];
  const csv = `\uFEFF${lines.map((line) => line
    .map((value) => `"${String(value).replace(/"/g, '""')}"`)
    .join(',')).join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `plot_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}
