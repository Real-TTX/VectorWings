// What the squadron says about what just happened. The story has its own lines (Levels.json, "radio"); these come in between and answer the flight: somebody is hit,
// asks for help, says thanks, counts along. Without the page and the sound, so the tests can fly it.
//   say(kind, t, who)   returns { speaker, text, mood, level } or null (too soon, nobody there, said lately)
//   level               0 chatter, only when nobody talks · 1 waits its turn · 2 now, whoever talks stops

/** kind: seconds until it may come again, how important, how it is said. `by`: only this pilot says it (the one it happened to). */
const RULES = {
    hit:      { every: 9,  level: 0, mood: 'alarm' },
    critical: { every: 24, level: 2, mood: 'alarm' },
    scrape:   { every: 16, level: 0, mood: 'alarm' },
    down:     { every: 4, level: 2, mood: 'hurt' },
    last:     { every: 4, level: 2, mood: 'hurt' },
    back:     { every: 4, level: 1, mood: 'glad' },
    help:     { every: 17, level: 1, mood: 'hurt', by: true },
    thanks:   { every: 6, level: 1, mood: 'glad', by: true },
    wingDown: { every: 5, level: 2, mood: 'hurt', by: true },
    wingBack: { every: 5, level: 0, mood: 'glad', by: true },
    streak:   { every: 20, level: 0, mood: 'glad' },
    many:     { every: 9, level: 1, mood: 'glad' },
    reflect:  { every: 22, level: 0, mood: 'glad' },
    laser:    { every: 6, level: 0, mood: 'glad' },
    bomb:     { every: 12, level: 0, mood: 'calm' },
    shield:   { every: 14, level: 0, mood: 'glad' },
    blast:    { every: 14, level: 0, mood: 'glad' },
    quiet:    { every: 26, level: 0, mood: 'calm' },
    attack:   { every: 30, level: 2, mood: 'alarm' },
    part:     { every: 3, level: 1, mood: 'glad' },
    aim:      { every: 18, level: 0, mood: 'calm' },
    nearly:   { every: 60, level: 2, mood: 'alarm' },
    core:     { every: 7, level: 1, mood: 'glad' },
    lost:     { every: 7, level: 1, mood: 'alarm' }
};

// Two to four ways to say it per pilot. {name} is the callsign of the player.
const LINES = {
    mira: {
        hit: ['Treffer! Bleib in Bewegung!', 'Nicht geradeaus fliegen, {name}!', 'Weich aus, ich halte dir den Rücken frei!'],
        critical: ['{name}, deine Schilde sind fast leer!', 'Noch so ein Treffer und du bist raus. Hol dir einen Ring!'],
        scrape: ['Vorsicht, die Felsen geben nicht nach!', 'Mehr Abstand, {name}!'],
        down: ['{name} ist unten! Formation halten!', 'Nein! {name}, melde dich!'],
        last: ['Das ist dein letztes Schiff, {name}. Pass auf dich auf.'],
        back: ['Da bist du ja wieder. Weiter gehts!', 'Schön, dich zu sehen, {name}.'],
        help: ['Ich hab einen am Heck. {name}, hilf mir!', 'Den werde ich nicht los!'],
        thanks: ['Danke, {name}. Der Fisch heute Abend geht auf mich.', 'Sauber! Danke, {name}!'],
        wingDown: ['Ich muss raus. Brakk, übernimm!', 'Getroffen! Ich drehe ab zur Reparatur!'],
        wingBack: ['Mira wieder in Formation.', 'Bin zurück. Was hab ich verpasst?'],
        streak: ['So fliegt man das, {name}!', 'Schöne Serie. Weiter so!'], many: ['Alle auf einmal! Großartig!', 'Das war die ganze Gruppe!'],
        reflect: ['Schöne Rolle!', 'Zurück zum Absender!'], laser: ['Neue Laser. Zeig, was sie können!'], bomb: ['Heb dir die Bombe gut auf.'],
        shield: ['Schilde laden. Gut gemacht.'], blast: ['Volltreffer!', 'Das hat aufgeräumt!'], quiet: ['Bleib wach, {name}. Es kommen noch mehr.', 'Nicht träumen, {name}!'],
        attack: ['Alle Staffeln: Angriff! Zielt auf die leuchtenden Teile!'], part: ['Ein Teil ist weg! Weiter!', 'Er hält das nicht ewig durch!'],
        aim: ['Auf die leuchtenden Stellen, {name}!', 'Nur wo es leuchtet, tut es ihm weh.'], nearly: ['Gleich haben wir ihn! Alles auf einmal!'],
        core: ['Kern zerstört!'], lost: ['Du hast einen Kern verloren, {name}!']
    },
    brakk: {
        hit: ['Das hat gescheppert. Alles dran, {name}?', 'Ducken, dann zurückschießen!', 'He! Den hättest du kommen sehen müssen.'],
        critical: ['Deine Kiste qualmt, {name}! Such dir einen Ring!', 'Schilde im Keller! Bleib hinter mir!'],
        scrape: ['Der Berg war zuerst da.', 'Lack ab? Schrauben kann ich.'],
        down: ['Verdammt! {name} ist runter!', 'Haltet durch, wir holen {name} zurück!'],
        last: ['Letztes Schiff im Hangar. Mach mir da keine Beule rein!'],
        back: ['Neue Kiste, neues Glück.', 'Na also. Rein da!'],
        help: ['Hier klebt einer an mir! {name}!', 'Mein Heck brennt gleich. Schafft den weg!'],
        thanks: ['Danke, {name}. Ich schulde dir eine Schicht.', 'Guter Schuss! Hätte ich auch geschafft. Fast.'],
        wingDown: ['Triebwerk hinüber! Ich muss in die Werkstatt!', 'Mist, die haben mich! Fliegt weiter!'],
        wingBack: ['Mit Klebeband geflickt. Brakk ist zurück!', 'So, wo waren wir?'],
        streak: ['Lass mir auch noch welche übrig!', 'Du räumst ja richtig auf!'], many: ['Ha! Die ganze Reihe!', 'Kegelabend!'],
        reflect: ['Haha! Da habt ihr euren Schuss!'], laser: ['Das ist mal ein Kaliber!'], bomb: ['Bombe an Bord. Nicht fallen lassen.'],
        shield: ['Frisch geladen. Läuft.'], blast: ['Bumm! So muss das!', 'Das hör ich noch in drei Tagen.'], quiet: ['Schläfst du, {name}? Da vorn sind Ziele!'],
        attack: ['Drauf! Immer dahin, wo es leuchtet!'], part: ['Das hat gesessen!', 'Schrott! Nächstes Teil!'],
        aim: ['Panzerung bringt nichts. Ziel auf das, was glüht!'], nearly: ['Der pfeift aus dem letzten Loch! Drauf!'],
        core: ['Ein Kern weniger!'], lost: ['Autsch. Das war dein Kern!']
    },
    sola: {
        hit: ['Du fliegst zu gerade, {name}.', 'Achte auf ihre Schüsse, nicht auf ihre Schiffe.', 'Roll dich weg!'],
        critical: ['{name}, deine Schilde! Zieh dich zurück!', 'Ein Treffer noch, {name}. Vorsichtig jetzt.'],
        scrape: ['Zu tief, {name}.', 'Du musst nicht jede Wand umarmen.'],
        down: ['{name}! Antworte!', 'Wir haben {name} verloren. Schließt die Lücke!'],
        last: ['Kein Schiff mehr in Reserve. Jetzt zählt es, {name}.'],
        back: ['Willkommen zurück, {name}.', 'Ich wusste, dass du wiederkommst.'],
        help: ['Zwei hinter mir. {name}, ich brauch dich!', 'Ich kann ihn nicht abschütteln!'],
        thanks: ['Danke, {name}. Das war knapp.', 'Gut gezielt. Danke.'],
        wingDown: ['Ich bin getroffen. Ich komme nach, versprochen!', 'Schilde weg. Sola dreht ab!'],
        wingBack: ['Sola ist wieder bei euch.', 'Ich hab doch gesagt, ich komme nach.'],
        streak: ['Elegant, {name}.', 'Keiner entkommt dir heute.'], many: ['Alle mit einem Schuss. Schön.', 'So spart man Energie.'],
        reflect: ['Hübsche Rolle.', 'Mit ihren eigenen Waffen.'], laser: ['Doppelt so schnell fertig. Gut.'], bomb: ['Eine Bombe mehr. Wähl den Moment gut.'],
        shield: ['Atme durch. Schilde stehen.'], blast: ['Das Licht sieht man bis Altglanz.'], quiet: ['Sie warten auf einen Fehler. Schieß zuerst, {name}.'],
        attack: ['Ich seh seine Schwachstellen. Sie leuchten. Feuer frei!'], part: ['Er wankt!', 'Treffer. Bleibt dran!'],
        aim: ['Ruhig zielen. Nur das Leuchten zählt.'], nearly: ['Er fällt auseinander. Nicht nachlassen!'],
        core: ['Kern gebrochen.'], lost: ['Du bist verwundbar, {name}!']
    },
    pip: {
        hit: ['Autsch! Alles okay, {name}?', 'Schildverlust! Schildverlust!', 'Linksrum! Nein, das andere Links!'],
        critical: ['{name}! Alarm! Schilde fast bei null!', 'Meine Anzeige von dir ist ganz rot! Ganz rot!'],
        scrape: ['Uiuiui, die Wand!', 'Das Ding vor dir heißt Felsen!'],
        down: ['{name}! Neeein!', 'Ich hab {name} nicht mehr auf dem Schirm!'],
        last: ['Äh, {name}? Das ist wirklich das allerletzte Schiff.'],
        back: ['{name} ist wieder da! {name} ist wieder da!', 'Signal stark. Hallo, {name}!'],
        help: ['Hilfe! Da ist einer hinter mir! {name}!', 'Weg, weg, weg! Holt den weg!'],
        thanks: ['Puh! Danke, {name}!', 'Du bist mein Held, {name}!'],
        wingDown: ['Ich trudle! Ich trudle! Bis gleich!', 'Alles blinkt! Pip meldet sich ab!'],
        wingBack: ['Da bin ich wieder! Habt ihr mich vermisst?', 'Pip auf Empfang!'],
        streak: ['Ich komm mit dem Zählen nicht mehr mit!', 'Wahnsinn, {name}!'], many: ['Eins, zwei, drei, vier... alle!', 'Boah! Alle weg!'],
        reflect: ['Hui! Mach das noch mal!'], laser: ['Laser verbessert! Darf ich auch mal?'], bomb: ['Bombe geladen. Bitte nicht auf mich!'],
        shield: ['Schilde plus plus plus!', 'Der Ring glitzert so schön.'], blast: ['Das war laut! Noch mal!'], quiet: ['Hallo? {name}? Da fliegen Ziele rum!'],
        attack: ['Die leuchtenden Teile! Die sind sein Schwachpunkt!'], part: ['Es ist ab! Es ist einfach ab!', 'Sein Schaltplan sieht gar nicht gut aus!'],
        aim: ['Laut Scanner hilft nur schießen, wo es leuchtet!'], nearly: ['Noch ein kleines bisschen! Gleich macht er puff!'],
        core: ['Kern kaputt, juhu!'], lost: ['Oh nein, dein Kern!']
    }
};
export const KINDS = Object.keys(RULES);
export const CHATTERERS = Object.keys(LINES);

export class Chatter {
    /** crew(): who flies along right now, [{ speaker, alive }] without the player. */
    constructor(crew, name, random = Math.random) {
        this.crew = crew;
        this.name = name;
        this.random = random;
        this.at = new Map();
        this.said = [];
        this.last = null;
    }

    say(kind, t, who = null) {
        const rule = RULES[kind];
        const key = rule.by ? kind + who : kind;
        if (t < (this.at.get(key) ?? -Infinity)) return null;
        const crew = this.crew().filter(({ speaker }) => LINES[speaker]?.[kind]);
        let speakers = rule.by ? crew.filter(c => c.speaker === who) : crew.filter(c => c.alive);
        // not always the same one
        if (speakers.length > 1) speakers = speakers.filter(c => c.speaker !== this.last);
        if (!speakers.length) return null;
        const { speaker } = speakers[Math.floor(this.random() * speakers.length)];
        const all = LINES[speaker][kind], fresh = all.filter(line => !this.said.includes(line));
        const line = (fresh.length ? fresh : all)[Math.floor(this.random() * (fresh.length || all.length))];
        this.said = [...this.said.slice(-24), line];
        this.last = speaker;
        this.at.set(key, t + rule.every);
        return { speaker, text: line.replaceAll('{name}', this.name), mood: rule.mood, level: rule.level };
    }
}

/** Reads the frames and tells what is worth a word. One per match. */
export class Watcher {
    constructor(chatter, tell) {
        this.chatter = chatter;
        this.tell = tell;
        this.rescue = new Map();
        this.kills = [];
        this.lastKill = null;
        this.shields = new Map();
        this.sinceBoss = null;
    }

    say(kind, t, who) {
        const line = this.chatter.say(kind, t, who);
        if (line) this.tell(line);
        return line;
    }

    /** A wingman lost shield. When it gets low he asks for help, and whoever shoots something down in the next seconds saved him. */
    wing(t, speaker, shield, max) {
        const before = this.shields.get(speaker) ?? shield;
        this.shields.set(speaker, shield);
        if (shield < before && shield > 0 && shield < max * .55 && this.say('help', t, speaker)) this.rescue.set(speaker, t + 7);
    }

    /** The player shot down `count` enemies at once. */
    kill(t, count = 1) {
        this.lastKill = t;
        for (let i = 0; i < count; i++) this.kills.push(t);
        this.kills = this.kills.filter(at => at > t - 5);
        for (const [speaker, until] of this.rescue) {
            this.rescue.delete(speaker);
            if (t < until && t > until - 6.2 && this.say('thanks', t, speaker)) return;
        }
        if (t < (this.cheered ?? 0)) return;
        const together = this.kills.filter(at => at > t - .35).length;
        if (together >= 3) this.say('many', t);
        else if (this.kills.length >= 6) this.say('streak', t);
    }

    /** A bomb caught several at once. What it shot down comes back from the room a moment later and is no second reason to cheer. */
    blast(t) {
        this.cheered = t + 2;
        this.say('blast', t);
    }

    /** Every frame of a stage: nothing shot for a long time although there is something to shoot. */
    watch(t, targets) {
        this.lastKill ??= t;
        if (targets < 2) this.lastKill = Math.max(this.lastKill, t - 9);
        else if (t - this.lastKill > 15 && this.say('quiet', t)) this.lastKill = t;
    }

    /** Every frame of a boss: health 0–1. */
    boss(t, health) {
        if (this.sinceBoss === null || health < this.health - .002) this.sinceBoss = t;
        this.health = health;
        if (health < .12 && !this.nearly) this.nearly = !!this.say('nearly', t);
        else if (t - this.sinceBoss > 11 && this.say('aim', t)) this.sinceBoss = t;
    }
}
