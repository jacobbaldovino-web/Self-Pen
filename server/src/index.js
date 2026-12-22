import { PORT, getDataDir } from './config.js';
import { createApp } from './app.js';

const { app } = createApp();

app.listen(PORT, () => {
  console.log(`Self-Pen running on http://localhost:${PORT}`);
  console.log(`Data directory: ${getDataDir()}`);
});
