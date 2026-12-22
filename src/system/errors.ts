import { notify } from './notifications';

let installed = false;
let lastReport = 0;

function report(title: string, body: string): void {
  const shell = document.getElementById('shell');
  if (!shell || shell.hidden) return;
  const now = Date.now();
  if (now - lastReport < 4000) return;
  lastReport = now;
  notify({
    title,
    body: body || 'Riprova. Se succede ancora, ricarica la pagina.',
    tone: 'error',
    icon: 'warning',
    timeout: 7000,
  });
}

function messageOf(value: unknown): string {
  if (value instanceof Error) return value.message;
  if (typeof value === 'string') return value;
  return '';
}

/** Cattura gli errori non gestiti e li mostra in modo leggibile, senza bloccare l'interfaccia. */
export function initErrorHandling(): void {
  if (installed) return;
  installed = true;
  window.addEventListener('error', (event) => {
    console.error('[Atelier] Errore non gestito:', event.error ?? event.message);
    report('Qualcosa non ha funzionato', messageOf(event.error) || messageOf(event.message));
  });
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[Atelier] Promessa rifiutata:', event.reason);
    report('Operazione non riuscita', messageOf(event.reason));
  });
}
