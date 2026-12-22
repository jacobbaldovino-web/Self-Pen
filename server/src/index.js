import { PORT, getDataDir } from './config.js';
import { createApp } from './app.js';

const { app } = createApp();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Self-Pen running on http://0.0.0.0:${PORT}`);
  console.log(`Data directory: ${getDataDir()}`);
});
