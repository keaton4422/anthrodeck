import React from 'react';
import { SPLASH_MS } from './lib/startUp';
import { createRoot } from 'react-dom/client';
import './global.css';
import App from './App';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

const root = createRoot(container);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Drop the boot splash from index.html once React has actually painted. Using the render callback
// rather than a timer means the splash lasts exactly as long as the boot does — on a fast machine
// it is a blink, and on a cold Deck launch it stays up for the whole wait instead of handing over
// to a black screen partway through.
// A timer backs it up: animation frames don't run while the window is hidden (started behind
// something, or on another desktop), and the splash would otherwise sit over the loaded app.
let bootDropped = false;
const dropBoot = () => {
  if (bootDropped) return;
  bootDropped = true;
  const boot = document.getElementById('boot');
  if (!boot) return;
  boot.style.transition = 'opacity 120ms ease-out';   // onto the start-up's own dark: nothing to see change
  boot.style.opacity = '0';
  setTimeout(() => boot.remove(), 140);
};
// Not before it has been up SPLASH_MS: a splash that flashes by reads as a glitch, and a launch with nothing
// on screen as hung.
requestAnimationFrame(() => setTimeout(dropBoot, Math.max(0, SPLASH_MS - performance.now())));
setTimeout(dropBoot, SPLASH_MS + 1500);
