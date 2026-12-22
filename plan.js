/* Plan czytania Biblii: karta tygodniowa (pon–ndz), zaległości i czytanie na zebranie. */
(() => {
const START = '2026-12-21';          // poniedziałek 1. wiersza karty
const PACE_FROM = '2026-12-22';      // od tego dnia liczą się dni bez czytania
const DEADLINE = '2027-12-31';       // cała Biblia w rok
const NAMES = ['Rodzaju','Wyjścia','Kapłańska','Liczb','Powtórzonego Prawa','Jozuego','Sędziów','Rut','1 Samuela','2 Samuela','1 Królów','2 Królów','1 Kronik','2 Kronik','Ezdrasza','Nehemiasza','Estery','Hioba','Psalmy','Przysłów','Kaznodziei','Pieśń nad Pieśniami','Izajasza','Jeremiasza','Lamentacje','Ezechiela','Daniela','Ozeasza','Joela','Amosa','Abdiasza','Jonasza','Micheasza','Nahuma','Habakuka','Sofoniasza','Aggeusza','Zachariasza','Malachiasza','Mateusza','Marka','Łukasza','Jana','Dzieje','Rzymian','1 Koryntian','2 Koryntian','Galatów','Efezjan','Filipian','Kolosan','1 Tesaloniczan','2 Tesaloniczan','1 Tymoteusza','2 Tymoteusza','Tytusa','Filemona','Hebrajczyków','Jakuba','1 Piotra','2 Piotra','1 Jana','2 Jana','3 Jana','Judy','Objawienie'];
const GROUPS = ['Ewangelie', 'Listy', 'Prawo', 'Psalmy', 'Historia', 'Poezje', 'Proroctwa'];
const SRC = [
 '39:1-2,3-4,5-7,8-10,11-13,14-16,17-19,20-22,23-25,26-28;40:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16;41:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16,17-18,19-20,21-22,23-24;42:1-2,3-4,5-6,7-9,10-12,13-15,16-18,19-21;43:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16,17-18,19-20,21-22,23-24,25-26,27-28',
 '44:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16;45:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16;46:1-3,4-5,6-8,9-10,11-13;47:1-3,4-6;48:1-3,4-6;49:1-2,3-4;50:1-2,3-4;51:1-3,4-5;52:1-3;53:1-3,4-6;54:1-2,3-4;55:1-3;56:1;57:1-4,5-7,8-10,11-13;58:1-3,4-5;59:1-3,4-5;60:1-3;61:1-2,3-5;62:1;63:1;64:1',
 '0:1-3,4-7,8-11,12-15,16-19,20-23,24-27,28-31,32-35,36-39,40-43,44-47,48-50;1:1-4,5-8,9-12,13-16,17-20,21-24,25-28,29-32,33-36,37-40;2:1-3,4-6,7-9,10-12,13-15,16-18,19-21,22-24,25-27;3:1-3,4-6,7-9,10-12,13-15,16-18,19-21,22-24,25-27,28-30,31-33,34-36;4:1-3,4-6,7-9,10-14,15-19,20-24,25-29,30-34',
 '18:1-2,3-5,6-8,9-11,12-14,15-17,18-20,21-23,24-26,27-29,30-32,33-35,36-38,39-41,42-44,45-47,48-50,51-53,54-56,57-59,60-62,63-65,66-68,69-71,72-74,75-77,78-80,81-83,84-86,87-89,90-92,93-95,96-98,99-101,102-104,105-107,108-110,111-113,114-116,117-118,119,120-121,122-124,125-127,128-130,131-133,134-136,137-139,140-142,143-145,146-148,149-150',
 '5:1-5,6-10,11-15,16-20,21-24;6:1-6,7-11,12-16,17-21;7:1-4;8:1-5,6-10,11-15,16-20,21-25,26-31;9:1-4,5-9,10-14,15-19,20-24;10:1-4,5-9,10-13,14-18,19-22;11:1-5,6-10,11-15,16-20,21-25;12:1-4,5-9,10-14,15-19,20-24,25-29;13:1-5,6-10,11-15,16-20,21-24,25-28,29-32,33-36;14:1-5,6-10;15:1-4,5-9,10-13;16:1-5,6-10',
 '17:1-2,3-4,5-6,7-8,9-10,11-12,13-14,15-16,17-18,19-20,21-22,23-24,25-26,27-28,29-30,31-32,33-34,35-36,37-38,39-40,41-42;19:1,2-3,4,5-6,7,8-9,10,11-12,13,14-15,16,17-18,19,20-21,22,23-24,25,26-27,28,29-30,31;20:1-2,3-4,5-6,7-8,9-10,11-12;21:1-2,3-4,5-6,7-8',
 '22:1-6,7-11,12-17,18-22,23-28,29-33,34-39,40-44,45-50,51-55,56-61,62-66;23:1-6,7-11,12-16,17-21,22-26,27-31,32-36,37-41,42-46,47-52;24:1-5;25:1-6,7-12,13-18,19-24,25-30,31-36,37-42,43-48;26:1-6,7-12;27:1-7,8-14;28:1-3;29:1-4,5-9;30:1;31:1-4;32:1-7;33:1-3;34:1-3;35:1-3;36:1-2;37:1-7,8-14;38:1-4;65:1-6,7-11,12-17,18-22',
];
const TRACKS = SRC.map(s => s.split(';').flatMap(part => {
  const [book, list] = part.split(':');
  return list.split(',').map(r => {
    const [a, b = a] = r.split('-').map(Number);
    return { book: +book, chapters: Array.from({ length: b - a + 1 }, (_, k) => a + k) };
  });
}));

/* czytanie na zebranie: poniedziałek tygodnia -> [księga, [rozdział, liczba wersetów], ...] (wol.jw.org, program zebrań) */
const MEETINGS = {
  '2026-12-21': [25, [7, 27], [8, 18]], '2026-12-28': [25, [9, 11], [10, 22]], '2027-01-04': [25, [11, 25], [12, 28]],
  '2027-01-11': [25, [13, 23], [14, 23]], '2027-01-18': [25, [15, 8], [16, 63]], '2027-01-25': [25, [17, 24], [18, 32]],
  '2027-02-01': [25, [19, 14], [20, 49]], '2027-02-08': [25, [21, 32], [22, 31]], '2027-02-15': [25, [23, 49], [24, 27]],
  '2027-02-22': [25, [25, 17], [26, 21]],
};

const day = s => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
const str = n => new Date(n * 864e5).toISOString().slice(0, 10);
const weekday = n => (n + 3) % 7;    // 0 = poniedziałek

function today(data, date) {
  const now = day(date), col = weekday(now), week = Math.max(0, Math.floor((now - day(START)) / 7));
  const before = (b, c) => { const v = data.bible.chapters[`${b.book}:${c}`]; return !!v && v !== date; };
  const open = b => b.chapters.some(c => !before(b, c));
  const overdue = [];
  for (let r = 0; r <= week; r++)
    for (let t = 0; t < 7; t++) if ((r < week || t < col) && TRACKS[t][r] && open(TRACKS[t][r])) overdue.push({ ...TRACKS[t][r], t, r, late: true });
  const read = new Set(data.derived.bibleDays);
  let missed = 0;
  for (let n = Math.max(now - 7, day(PACE_FROM)); n < now; n++) if (!read.has(str(n))) missed++;
  const lazy = missed >= 5 ? 3 : missed >= 3 ? 2 : 1;
  // ile fragmentów dziennie trzeba, żeby zdążyć przed terminem (to, co przeczytane, odpada)
  const left = TRACKS.flat().filter(open).length, daysLeft = Math.max(1, day(DEADLINE) - now + 1);
  const need = Math.ceil(left / daysLeft), size = Math.max(lazy, Math.min(need, 5));
  let chaptersLeft = 0;
  for (const b of TRACKS.flat()) chaptersLeft += b.chapters.filter(c => !before(b, c)).length;

  const picks = [];
  const add = x => { if (picks.length < size && !picks.some(p => p.t === x.t && p.r === x.r)) picks.push(x); };
  const planned = TRACKS[col][week];
  if (planned && open(planned)) add({ ...planned, t: col, r: week });
  else if (overdue.length) add(overdue[0]);
  overdue.forEach(add);
  // dalej: kolejne nieprzeczytane z dzisiejszej kategorii, a gdy się skończy, z pozostałych
  for (let k = 0; k < 7; k++) {
    const t = (col + k) % 7;
    TRACKS[t].forEach((b, r) => { if (open(b)) add({ ...b, t, r, late: r < week }); });
  }
  return {
    missed, size, need, lazy, chaptersLeft, daysLeft, deadline: DEADLINE, overdue: overdue.length, group: GROUPS[col],
    items: picks.map(p => ({
      book: p.book, group: GROUPS[p.t], late: !!p.late,
      chapters: p.chapters.filter(c => !before(p, c)),
      done: p.chapters.every(c => data.bible.chapters[`${p.book}:${c}`]),
    })),
  };
}

function family(date) {
  const now = day(date), thu = now + (3 - weekday(now) + 7) % 7, monday = str(thu - 3), m = MEETINGS[monday];
  const out = { monday, thursday: str(thu), book: m && m[0], chapters: m ? m.slice(1).map(x => x[0]) : [], days: [] };
  if (!m) return out;
  const verses = m.slice(1).flatMap(([c, n]) => Array.from({ length: n }, (_, v) => [c, v + 1]));
  for (let k = 0; k < 7; k++) {
    const part = verses.slice(Math.floor(k * verses.length / 7), Math.floor((k + 1) * verses.length / 7));
    const byCh = new Map();
    for (const [c, v] of part) byCh.set(c, [byCh.get(c)?.[0] ?? v, v]);
    out.days.push({ date: str(thu - 6 + k), text: [...byCh].map(([c, [a, b]]) => `${c}:${a}${b > a ? '–' + b : ''}`).join('; ') });
  }
  return out;
}

const label = (book, ch) => `${NAMES[book]} ${ch.length > 2 ? ch[0] + '–' + ch[ch.length - 1] : ch.join(', ')}`;
const short = (data, date) => today(data, date).items.map(i => label(i.book, i.chapters)).join(', ');

window.Plan = { today, family, label, short, TRACKS, NAMES };
})();
