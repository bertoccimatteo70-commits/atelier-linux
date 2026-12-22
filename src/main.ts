import './ui/fonts';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/components.css';
import './ui/styles/install.css';
import './ui/styles/shell.css';
import './ui/styles/windows.css';
import './ui/styles/tablet.css';
import './ui/styles/apps.css';
import './ui/styles/settings.css';
import './ui/styles/google.css';
import './ui/styles/clock.css';
import './ui/styles/games.css';
import './ui/styles/store.css';
import './ui/styles/webapp.css';
import './ui/styles/glass.css';
import './ui/styles/motion.css';
import './ui/styles/extras.css';
import { kernel } from './kernel';
import { errorText } from './kernel/errors';
import { initInstall } from './system/install';
import { initOnboarding } from './system/onboarding';
import { initShell } from './system/shell';
import { applySplash } from './system/theme';
import { initUpdates } from './system/updates';
import { loadInstalledApps } from './system/webapps';

async function start(): Promise<void> {
  const boot = document.getElementById('boot');
  try {
    await kernel.boot();
    applySplash(kernel.settings.get());
    await loadInstalledApps();
    initShell();
    initInstall();
    initUpdates();
    boot?.remove();
    void initOnboarding();
  } catch (error) {
    console.error(error);
    if (boot) {
      boot.classList.add('boot-error');
      boot.textContent = `Atelier Linux non è partito: ${errorText(error)}`;
    }
  }
}

void start();
