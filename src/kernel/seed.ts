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

export const BENVENUTO_NOTE = `Benvenuto in Atelier Linux 2.1.

Questa è una nota. La trovi qui, in File e dal terminale.
Scrivi quanto vuoi: si salva da solo, anche senza rete.`;

export const GUIDE_TEXT = `Guida di Atelier Linux

## Benvenuto
Atelier Linux è una distro che vive nel browser. I file, le note, le app installate e le impostazioni restano salvati in questo browser, anche dopo la chiusura. Non è un vero kernel Linux: è un sistema completo che gira nella scheda, con dati persistenti.

## Finestre, schede e scorciatoie
Trascina una finestra dalla barra del titolo. Portala ai bordi dello schermo per agganciarla a metà o a tutto schermo: compare un'anteprima con l'etichetta della zona. Usa i pulsanti in alto a destra per aggiungere una scheda, ridurre, ingrandire o chiudere. Riducendo una finestra, questa vola verso l'icona nella barra in basso; toccando l'icona torna su con un'animazione.
Le schede permettono di tenere più app nella stessa finestra: premi + oppure Ctrl+T per aggiungerne una, Ctrl+W per chiudere quella attiva, e clicca una scheda per passare da un'app all'altra. Le finestre aperte compaiono nella barra in basso: tocca un'icona per passare da una all'altra. Ctrl+K (o Cmd+K) apre il menu di avvio con la ricerca.

## Tablet
Sul tablet un'applicazione alla volta riempie lo schermo. La striscia in alto ha orologio, stato e il pulsante per tornare alla schermata iniziale. Il dock in basso ha icone grandi. Tieni premuto per aprire il menu contestuale. Scorri verso l'alto dal bordo inferiore per vedere le app recenti.

## Negozio, PWA e app web
Il Negozio elenca app web e giochi gratuiti. Una PWA è un sito con un manifest e un service worker: può funzionare offline e comportarsi come un'app. Un sito web semplice invece ha bisogno della rete. In questa versione puoi installare e disinstallare le app dal Negozio: quelle installate compaiono nel menu Start, nella ricerca, sulla scrivania e nel dock, ognuna con la sua icona e la sua finestra.
Quando apri un'app web, Atelier prova a mostrarla dentro una finestra. Alcuni siti bloccano l'apertura dentro altre pagine: in quel caso usa "Apri in scheda". In Impostazioni > PWA e app web scegli se aprire le app web dentro Atelier o in una scheda del browser. Il browser non permette di installare una PWA di un altro sito al posto suo: l'installazione in Atelier aggiunge l'app al sistema, mentre per installare la PWA come app autonoma serve il pulsante del browser.

## Aspetto e vetro
In Impostazioni > Aspetto scegli tema chiaro, scuro o automatico, il colore d'accento, anche personalizzato, e lo sfondo, anche con una tua immagine. Puoi attivare il movimento lento dello sfondo, legare i colori dello sfondo al tema, accendere la modalità notte automatica con la fascia oraria che preferisci (predefinita 21–7) e lo sfondo ad alto contrasto. Il pannello Liquid Glass regola tinta del vetro, sfocatura, trasparenza, intensità del riflesso, riflesso che segue il mouse e granulosità. Nella sezione Finestre scegli angoli, ombre, barra del titolo compatta, schede nella stessa finestra e aspetto delle finestre inattive. C'è anche l'anteprima dal vivo e puoi scegliere stile icone, movimento a 3 livelli (tutto, essenziale, niente), cursore con accento e la schermata di avvio personalizzata con logo e colore, con il pulsante Prova. Con la modalità prestazioni il vetro diventa quasi solido e le animazioni si fermano: è pensata per tablet e dispositivi meno potenti.

## Scrivania, dock e interfaccia
In Impostazioni > Scrivania e dock puoi mostrare o nascondere le icone sulla scrivania, cambiare la dimensione del dock, mostrare i nomi delle app aperte e attivare l'ingrandimento dinamico delle icone. Sulla scrivania trascina un'icona per cambiarne l'ordine: la disposizione resta salvata, e il pulsante Riordina la rimette come prima. La barra in basso anima le icone: si ingrandiscono seguendo il puntatore, rimbalzano quando apri un'app e mostrano un alone luminoso su quella attiva. In Aspetto regoli anche la dimensione delle icone e quella dell'interfaccia.

## File e copie
File mostra l'albero: Home, Documenti, Note e Sistema (sola lettura). In Impostazioni > Backup e ripristino esporti una copia di file, note, impostazioni e app installate, la importi su un altro browser o crei un punto di ripristino locale. Prima di importare o azzerare, Atelier salva da sola una copia locale dell'ultimo stato.

## Impostazioni
Il pannello Impostazioni raccoglie: Aspetto, Scrivania e dock, Applicazioni, PWA e app web, Notifiche e permessi, Lingua, data e ora, Spazio e file, Backup e ripristino, Sistema, Informazioni e processi. Ogni opzione funziona davvero e si vede subito.

## Terminale
Il terminale lavora sugli stessi file delle altre applicazioni. Scrivi "help" per l'elenco dei comandi. Usa > e >> per scrivere su un file, e | per passare il risultato a grep, wc, head, tail o sort. Il tasto Tab completa comandi e percorsi; le frecce richiamano i comandi precedenti. Prova sysinfo, df e ps.

## Giochi
Lanterna è un puzzle di specchi: inclina gli specchi e accendi il raggio per raccogliere tutte le stelle e uscire dal lato giusto. Battito è un gioco di riflessi: tocca quando l'ago passa nell'arco acceso. I record restano salvati.

## Google
Google cerca solo dentro Atelier: applicazioni, app installate, file, note, impostazioni e sezioni di questa guida. Non serve la rete.`;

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
