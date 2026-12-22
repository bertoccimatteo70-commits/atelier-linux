import type { FsNode } from './types';
import {
  DOCS_DIR,
  HOME_DIR,
  KERNEL_NAME,
  KERNEL_VERSION,
  NOTES_DIR,
  RELEASE,
  SYSTEM_DIR,
  SYSTEM_NAME,
  SYSTEM_VERSION,
} from './version';

export const BENVENUTO_NOTE = `Benvenuto in Atelier Linux.

Questa è una nota. La trovi qui, in File e dal terminale.
Scrivi quanto vuoi: si salva da solo.`;

export const GUIDE_TEXT = `Guida di Atelier Linux

## Benvenuto
Atelier Linux è una distro che vive nel browser. I file, le note e le impostazioni restano salvati in questo browser, anche dopo la chiusura.

## Finestre
Trascina una finestra dalla barra del titolo. Portala ai bordi dello schermo per agganciarla a metà o a tutto schermo. Usa i pulsanti in alto a destra per ridurre, ingrandire o chiudere. Con Esc chiudi menu e finestre di dialogo.

## Tablet
Sul tablet un'applicazione alla volta riempie lo schermo. La striscia in alto ha orologio, stato e il pulsante per tornare alla schermata di partenza. La barra in basso ha icone grandi. Tieni premuto per aprire il menu contestuale.

## File e copie
File mostra l'albero: Home, Documenti, Note e Sistema (sola lettura). In Impostazioni, sezione Dati, puoi esportare una copia di tutti i file e delle impostazioni, importarla su un altro browser o cancellare tutto.

## Terminale
Il terminale lavora sugli stessi file delle altre applicazioni. Scrivi "help" per l'elenco dei comandi. Usa > e >> per scrivere su un file, e | per passare il risultato a grep, wc, head, tail o sort. Il tasto Tab completa comandi e percorsi; le frecce richiamano i comandi precedenti.

## Giochi
Lanterna è un puzzle di specchi: inclina gli specchi e accendi il raggio per raccogliere tutte le stelle e uscire dal lato giusto. Battito è un gioco di riflessi: tocca quando l'ago passa nell'arco acceso. I record restano salvati.

## Google
Google cerca solo dentro Atelier: applicazioni, file, note, impostazioni e sezioni di questa guida. Non serve la rete.`;

export function seedFs(now = Date.now()): FsNode[] {
  const dir = (path: string, readonly = false): FsNode => ({
    path,
    kind: 'dir',
    updatedAt: now,
    ...(readonly ? { readonly: true } : {}),
  });
  const file = (path: string, content: string, readonly = false): FsNode => ({
    path,
    kind: 'file',
    content,
    updatedAt: now,
    ...(readonly ? { readonly: true } : {}),
  });

  return [
    dir('/'),
    dir('/home'),
    dir(HOME_DIR),
    dir(DOCS_DIR),
    dir(NOTES_DIR),
    file(`${NOTES_DIR}/benvenuto.txt`, BENVENUTO_NOTE),
    dir(SYSTEM_DIR, true),
    file(`${SYSTEM_DIR}/versione.txt`, `${SYSTEM_NAME} ${SYSTEM_VERSION}\n`, true),
    file(`${SYSTEM_DIR}/kernel.txt`, `${KERNEL_NAME} ${KERNEL_VERSION}\n`, true),
    file(`${SYSTEM_DIR}/rilascio.txt`, `${RELEASE}\n`, true),
    file(`${SYSTEM_DIR}/guida.txt`, GUIDE_TEXT, true),
  ];
}
