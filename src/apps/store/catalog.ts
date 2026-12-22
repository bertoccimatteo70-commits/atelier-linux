export interface StoreApp {
  name: string;
  url: string;
  desc: string;
  cat: string;
  pwa?: boolean;
}

export const STORE_CATEGORIES = [
  'Tutte',
  'Produttività',
  'Note e lettura',
  'Mappe e meteo',
  'Musica e video',
  'Giochi',
  'Scuola e strumenti',
] as const;

export const STORE_APPS: StoreApp[] = [
  // Produttività
  { name: 'Excalidraw', url: 'https://excalidraw.com/', desc: 'Lavagna a mano libera, anche offline.', cat: 'Produttività', pwa: true },
  { name: 'tldraw', url: 'https://tldraw.com/', desc: 'Lavagna rapida con disegno e frecce.', cat: 'Produttività' },
  { name: 'Photopea', url: 'https://photopea.com/', desc: 'Editor immagini completo, apre PSD.', cat: 'Produttività', pwa: true },
  { name: 'Squoosh', url: 'https://squoosh.app/', desc: 'Comprime le immagini in locale.', cat: 'Produttività', pwa: true },
  { name: 'TinyWow', url: 'https://tinywow.com/', desc: 'Centinaia di strumenti per i file.', cat: 'Produttività' },
  { name: 'PDF24 Tools', url: 'https://tools.pdf24.org/it/', desc: 'Unire, dividere e convertire PDF.', cat: 'Produttività' },
  { name: 'EverydayTab', url: 'https://everydaytab.com/', desc: '200 strumenti PDF, immagini e video.', cat: 'Produttività' },
  { name: 'MyFreeTools', url: 'https://myfreetools.com/', desc: 'PDF, immagini, QR e password.', cat: 'Produttività' },
  { name: 'Pomofocus', url: 'https://pomofocus.io/', desc: 'Timer Pomodoro per lo studio.', cat: 'Produttività', pwa: true },
  { name: 'Jitsi Meet', url: 'https://meet.jit.si/', desc: 'Videochiamate senza account.', cat: 'Produttività' },
  { name: 'Untools', url: 'https://untools.co/', desc: 'Schede di pensiero e problem solving.', cat: 'Produttività' },
  // Note e lettura
  { name: 'Ufumbuzi Notes', url: 'https://ufumbuzi.com/notes/', desc: 'Note offline con ricerca.', cat: 'Note e lettura', pwa: true },
  { name: 'EPUB Reader', url: 'https://epub.ufumbuzi.com/', desc: 'Legge libri EPUB nel browser.', cat: 'Note e lettura', pwa: true },
  { name: 'Checklists Manager', url: 'https://ufumbuzi.com/lists/', desc: 'Liste di cose da fare.', cat: 'Note e lettura', pwa: true },
  { name: 'Anonynote', url: 'https://anonynote.org/', desc: 'Note anonime, senza login.', cat: 'Note e lettura', pwa: true },
  { name: 'Dictation.io', url: 'https://dictation.io/', desc: 'Dettatura vocale nel testo.', cat: 'Note e lettura' },
  { name: 'OneLook', url: 'https://onelook.com/', desc: 'Dizionario e sinonimi.', cat: 'Note e lettura' },
  { name: 'Habit Tracker', url: 'https://cloudmaking.co.uk/tracker', desc: 'Abitudini con calendario.', cat: 'Note e lettura', pwa: true },
  { name: 'Sleep Analyzer', url: 'https://cloudmaking.co.uk/sleep-analyzer', desc: 'Analizza i rumori notturni.', cat: 'Note e lettura', pwa: true },
  // Mappe e meteo
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/', desc: 'La mappa libera del mondo.', cat: 'Mappe e meteo' },
  { name: 'Organic Maps', url: 'https://organicmaps.app/', desc: 'Mappe offline per telefono.', cat: 'Mappe e meteo', pwa: true },
  { name: 'All Maps Tools', url: 'https://allmaptools.com/', desc: 'Misura distanze e coordinate.', cat: 'Mappe e meteo' },
  { name: 'MapBench', url: 'https://mapbench.site/', desc: '496 strumenti su mappe.', cat: 'Mappe e meteo' },
  { name: 'Onlinemapmaker', url: 'https://onlinemapmaker.com/', desc: 'Crea mappe personalizzate.', cat: 'Mappe e meteo' },
  { name: 'What3words', url: 'https://what3words.com/', desc: 'Ogni punto in tre parole.', cat: 'Mappe e meteo' },
  { name: 'Windy', url: 'https://www.windy.com/', desc: 'Meteo, vento e radar.', cat: 'Mappe e meteo', pwa: true },
  { name: 'MeteoVia', url: 'https://meteovia.app/', desc: 'Previsioni per 10 giorni.', cat: 'Mappe e meteo', pwa: true },
  // Musica e video
  { name: 'Radio Garden', url: 'https://radio.garden/', desc: 'Radio dal mondo su un globo.', cat: 'Musica e video', pwa: true },
  { name: 'Lofi Music', url: 'https://lofimusic.app/', desc: 'Radio lofi per studiare.', cat: 'Musica e video', pwa: true },
  { name: 'Air Drift', url: 'https://airdrift.stream/', desc: '59.000 stazioni radio.', cat: 'Musica e video', pwa: true },
  { name: 'SoundCloud', url: 'https://soundcloud.com/', desc: 'Musica indipendente.', cat: 'Musica e video', pwa: true },
  { name: 'Spotify Web', url: 'https://open.spotify.com/', desc: 'Ascolta e crea playlist.', cat: 'Musica e video', pwa: true },
  { name: 'Ableton Learning Music', url: 'https://learningmusic.ableton.com/', desc: 'Impara a fare ritmi.', cat: 'Musica e video' },
  { name: 'Learning Synths', url: 'https://learningsynths.ableton.com/', desc: 'Impara i sintetizzatori.', cat: 'Musica e video' },
  { name: 'LK Forge Music', url: 'https://lkforge.com/tools/', desc: 'Piano, metronomo e accordi.', cat: 'Musica e video' },
  { name: 'Vocal Remover', url: 'https://vocalremover.org/', desc: 'Separa voce e musica.', cat: 'Musica e video' },
  { name: '123apps', url: 'https://123apps.com/', desc: 'Taglia e converti audio e video.', cat: 'Musica e video' },
  // Giochi famosi
  { name: 'Chess.com', url: 'https://www.chess.com/', desc: 'Scacchi online, lezioni e puzzle.', cat: 'Giochi', pwa: true },
  { name: 'Lichess', url: 'https://lichess.org/', desc: 'Scacchi gratis e open source.', cat: 'Giochi', pwa: true },
  { name: 'Duolingo', url: 'https://www.duolingo.com/', desc: 'Impari le lingue giocando.', cat: 'Scuola e strumenti', pwa: true },
  { name: 'Monopoly', url: 'https://www.monopoly.com/', desc: 'Il gioco da tavolo online.', cat: 'Giochi', pwa: true },
  { name: 'UNO', url: 'https://www.letsplayuno.com/', desc: 'Le carte colorate.', cat: 'Giochi', pwa: true },
  { name: 'Scrabble', url: 'https://www.scrabble.com/', desc: 'Parole in croce.', cat: 'Giochi', pwa: true },
  { name: 'Ruzzle', url: 'https://www.ruzzle.it/', desc: 'Trova parole su griglia.', cat: 'Giochi' },
  { name: 'Wordle', url: 'https://www.nytimes.com/games/wordle/', desc: 'La parola del giorno, 6 tentativi.', cat: 'Giochi' },
  { name: 'Connections', url: 'https://www.nytimes.com/games/connections', desc: 'Collega gruppi di parole.', cat: 'Giochi' },
  { name: 'Spelling Bee', url: 'https://www.nytimes.com/puzzles/spelling-bee', desc: 'L’ape delle parole.', cat: 'Giochi' },
  { name: 'The Mini', url: 'https://www.nytimes.com/games/mini-crossword', desc: 'Incrociata veloce del NYT.', cat: 'Giochi' },
  { name: 'Sudoku.com', url: 'https://sudoku.com/', desc: 'Sudoku facile e difficile.', cat: 'Giochi', pwa: true },
  { name: 'Mahjong Solitaire', url: 'https://www.mahjongsolitaire.com/', desc: 'Il mahjong classico.', cat: 'Giochi', pwa: true },
  { name: 'Solitaired', url: 'https://solitaired.com/', desc: 'Solitario del giorno.', cat: 'Giochi', pwa: true },
  { name: 'FreeCell', url: 'https://freecell.net/', desc: 'Il solitario di Windows.', cat: 'Giochi', pwa: true },
  { name: 'Spider Solitaire', url: 'https://www.playspider.com/', desc: 'Solitario ragno.', cat: 'Giochi', pwa: true },
  { name: 'Minesweeper Online', url: 'https://minesweeper.online/', desc: 'Campo minato.', cat: 'Giochi', pwa: true },
  { name: 'Pac-Man', url: 'https://www.pacman.ie/', desc: 'Il labirinto più famoso.', cat: 'Giochi' },
  { name: 'Tetris', url: 'https://tetris.com/play-tetris', desc: 'Blocchi che cadono.', cat: 'Giochi', pwa: true },
  { name: 'Dino Run', url: 'https://chromedino.com/', desc: 'Il dinosauro di Chrome.', cat: 'Giochi' },
  { name: 'Flappy Bird', url: 'https://flappybird.ee/', desc: 'L’uccellino e i tubi.', cat: 'Giochi', pwa: true },
  { name: '2048', url: 'https://play2048.co/', desc: 'Unisci i numeri fino a 2048.', cat: 'Giochi' },
  { name: 'Pool', url: 'https://www.pool.com/', desc: 'Biliardo online.', cat: 'Giochi' },
  { name: 'Angry Birds', url: 'https://www.angrybirds.com/', desc: 'Lancia gli uccelli.', cat: 'Giochi', pwa: true },
  { name: 'Candy Crush', url: 'https://www.candycrush.com/', desc: 'Abbina i caramelli.', cat: 'Giochi', pwa: true },
  { name: 'Bejeweled', url: 'https://www.bejeweled.com/', desc: 'Diamanti in fila.', cat: 'Giochi', pwa: true },
  { name: 'Cut the Rope', url: 'https://www.cuttherope.net/', desc: 'Taglia la corda.', cat: 'Giochi', pwa: true },
  { name: 'Slither.io', url: 'https://slither.io/', desc: 'Il serpente multigiocatore.', cat: 'Giochi', pwa: true },
  { name: 'Agar.io', url: 'https://agar.io/', desc: 'Cellula che mangia.', cat: 'Giochi', pwa: true },
  { name: 'Krunker.io', url: 'https://krunker.io/', desc: 'Sparatutto nel browser.', cat: 'Giochi', pwa: true },
  { name: 'Skribbl.io', url: 'https://skribbl.io/', desc: 'Disegna e indovina.', cat: 'Giochi', pwa: true },
  { name: 'Gartic Phone', url: 'https://garticphone.com/', desc: 'Il telefono senza fili disegnato.', cat: 'Giochi', pwa: true },
  { name: 'Codenames', url: 'https://www.codenamesgame.com/', desc: 'Indovinelli a parole in squadra.', cat: 'Giochi', pwa: true },
  { name: 'Jackbox', url: 'https://www.jackboxgames.com/', desc: 'Giochi di gruppo con il telefono.', cat: 'Giochi', pwa: true },
  { name: 'GeoGuessr', url: 'https://www.geoguessr.com/', desc: 'Indovina dove sei nel mondo.', cat: 'Giochi', pwa: true },
  { name: 'Worldle', url: 'https://worldle.teuteuf.fr/', desc: 'Indovina il paese dalla sagoma.', cat: 'Giochi' },
  { name: 'Globle', url: 'https://globle-game.com/', desc: 'Il paese del giorno.', cat: 'Giochi' },
  { name: 'Kongregate', url: 'https://www.kongregate.com/', desc: 'Giochi HTML5 da provare.', cat: 'Giochi', pwa: true },
  // Giochi vari
  { name: 'Yard Maths Giochi', url: 'https://yardmaths.com/games/', desc: 'Snake, Sudoku, Solitaire e altri.', cat: 'Giochi' },
  { name: 'Full To Play Puzzles', url: 'https://www.freetoplaypuzzles.com/', desc: '44 giochi con puzzle del giorno.', cat: 'Giochi' },
  { name: 'izn.games', url: 'https://izngames.com/', desc: '74 giochi senza download.', cat: 'Giochi' },
  { name: 'Pocket Arcade', url: 'https://mypocketarcade.com/', desc: '15 giochi in una pagina.', cat: 'Giochi' },
  { name: 'PlayDash', url: 'https://playdash.gg/', desc: 'Arcade con sfide giornaliere.', cat: 'Giochi' },
  { name: 'Bored Zone', url: 'https://www.boredzone.app/', desc: 'Memory, 2048, parole e crucipuzzle.', cat: 'Giochi' },
  { name: 'FindPicked Giochi', url: 'https://findpicked.com/games', desc: 'Oltre 100 giochi senza registrazione.', cat: 'Giochi' },
  { name: 'AltfTool Giochi', url: 'https://www.altftool.com/tools/games', desc: '176 giochi in una pagina.', cat: 'Giochi' },
  { name: 'Ozoud Games', url: 'https://www.ozoud.com/', desc: 'Classici del browser.', cat: 'Giochi' },
  // Scuola e strumenti
  { name: 'Khan Academy', url: 'https://www.khanacademy.org/', desc: 'Migliaia di lezioni gratuite.', cat: 'Scuola e strumenti', pwa: true },
  { name: 'GeoGebra', url: 'https://www.geogebra.org/', desc: 'Matematica e grafici.', cat: 'Scuola e strumenti', pwa: true },
  { name: 'DevDocs', url: 'https://devdocs.io/', desc: 'Documentazione per programmare.', cat: 'Scuola e strumenti', pwa: true },
  { name: 'Method of Action', url: 'https://method.ac/', desc: 'Impara il design giocando.', cat: 'Scuola e strumenti' },
  { name: 'Codingame', url: 'https://www.codingame.com/start', desc: 'Impara a programmare sfidando.', cat: 'Scuola e strumenti' },
  { name: 'Class Central', url: 'https://classcentral.com/', desc: 'Corsi gratuiti online.', cat: 'Scuola e strumenti' },
  { name: 'PWA Directory', url: 'https://pwa.directory/', desc: 'Catalogo di PWA da installare.', cat: 'Scuola e strumenti', pwa: true },
  { name: 'Awesome PWA', url: 'https://github.com/hemanth/awesome-pwa', desc: 'Lista di PWA da provare.', cat: 'Scuola e strumenti' },
  { name: 'Ufumbuzi Store', url: 'https://ufumbuzi.com/', desc: '52 app offline gratuite.', cat: 'Scuola e strumenti', pwa: true },
];

export function searchStore(query: string, cat: string): StoreApp[] {
  const q = query.trim().toLowerCase();
  return STORE_APPS.filter((app) => {
    const catOk = cat === 'Tutte' || app.cat === cat;
    if (!catOk) return false;
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.desc.toLowerCase().includes(q) ||
      app.cat.toLowerCase().includes(q)
    );
  });
}
