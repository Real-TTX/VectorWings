// Film 0 opens the campaign. Each subsequent film follows a successful chapter.
const shot = (seconds, camera, speaker, line, gesture = 'rest', mood = 'calm', cue) =>
    ({ seconds, camera, speaker, line, gesture, mood, cue });

export const FILMS = [
    {
        title: 'Das falsche Signal', place: 'Kaskade · Im Orbit', music: 'intro', projection: 'fleet',
        shots: [
            shot(5, 'convoy', null, 'Die letzte Fähre hat am Flusshafen abgelegt.', 'rest', 'calm', 'pass'),
            shot(3.9, 'wide', 'pip', 'Zwölf Fähren. Alle auf Kurs. Du kannst sie reinholen, Mira.', 'console'),
            shot(3.8, 'mira', 'mira', 'Hier spricht Mira. Willkommen an Bord der …', 'ear', 'happy'),
            shot(4.5, 'table', 'echo', 'Hier spricht Mira. Sofort umkehren. Zurück in die Schlucht.', 'rest', 'angry', 'signal'),
            shot(3.2, 'pair', 'pip', 'Wieso schickst du sie zurück?', 'point', 'concerned'),
            shot(3.2, 'mira', 'mira', 'Pip. Mein Mikro ist aus.', 'ear', 'concerned', 'ping'),
            shot(4.3, 'turn', 'sola', 'Die erste Fähre dreht ab. Die anderen folgen ihr!', 'console', 'concerned', 'pass'),
            shot(3.8, 'brakk', 'brakk', 'Da unten wartet der Flusswächter auf sie.', 'point', 'angry', 'scan'),
            shot(3, 'sola', 'sola', 'Bis zum Hafen schaffen sie es nie.', 'console', 'concerned'),
            shot(3.6, 'command', 'mira', 'Dann fliegen wir ihnen entgegen. Alle zu den Maschinen!', 'point', 'angry', 'hatch'),
            shot(4.8, 'launch', null, null, 'rest', 'calm', 'warp')
        ]
    },
    {
        title: 'Drei Schläge', place: 'Kaskade · Nach der Rettung', music: 'mystery', projection: 'train',
        shots: [
            shot(3.7, 'wide', 'sola', 'Alle zwölf in Sicherheit. Zeig uns den Mitschnitt, Pip.', 'ear', 'happy', 'hatch'),
            shot(3.5, 'table', 'echo', 'Sofort umkehren. Zurück in die Schlucht.', 'rest', 'angry', 'signal'),
            shot(3.2, 'brakk', 'brakk', 'Halt. Spiel das Ende noch mal.', 'ear', 'concerned'),
            shot(3.7, 'left', 'brakk', 'Drei Schläge, dann eine Pause. Ich kenne diese Brücke.', 'point', 'happy', 'rails'),
            shot(3.5, 'pip', 'pip', 'Die Güterbahn auf Sirok! Sie fährt noch.', 'console', 'happy', 'scan'),
            shot(3.5, 'launch', 'mira', 'Dann kriegen wir den Zug noch.', 'rest', 'calm', 'pass')
        ]
    },
    {
        title: 'Leere Fracht', place: 'Sirok · Über der Glutschlucht', music: 'mystery', projection: 'cargo',
        shots: [
            shot(3.2, 'orbit', 'pip', 'Der Funkwagen hat seine Türen geöffnet.', 'console', 'calm', 'hatch'),
            shot(3, 'pip', 'pip', 'Er ist leer. Kein Sender. Gar nichts.', 'console', 'concerned'),
            shot(4, 'right', 'sola', 'Und die zwei Tonnen auf der Frachtliste?', 'point', 'concerned'),
            shot(4, 'table', 'pip', 'Abgeholt vor genau einer Stunde. Von einem Schlepper.', 'console', 'calm', 'scan'),
            shot(3.6, 'brakk', 'brakk', 'Das Siegel am Heck gehört zur Werft von Veyra.', 'point', 'calm', 'ping'),
            shot(3.9, 'launch', 'mira', 'Kurs auf die Werft. Bevor er wieder abhebt.', 'rest', 'calm', 'warp')
        ]
    },
    {
        title: 'Südterminal', place: 'Veyra · Äußerer Ring', music: 'danger', projection: 'city',
        shots: [
            shot(3.5, 'orbit', 'brakk', 'Die Fregatte ist erledigt. Warum blinkt das Ding noch?', 'rest', 'concerned', 'pass'),
            shot(4.5, 'table', 'pip', 'Die Befehle sind schon raus. Der letzte ging nach Altglanz.', 'console', 'concerned', 'signal'),
            shot(3.5, 'sola', 'sola', 'Welches Terminal, Pip?', 'ear', 'concerned'),
            shot(3.2, 'right', 'pip', 'Süd. Sola, ist dein Bruder noch dort?', 'rest', 'concerned', 'ping'),
            shot(4.2, 'sola', 'sola', 'Er lässt die letzte Fähre erst los, wenn alle Kinder sitzen.', 'rest', 'concerned'),
            shot(3.6, 'command', 'mira', 'Dann holen wir ihn da raus. Du führst uns an.', 'point', 'calm', 'hatch')
        ]
    },
    {
        title: 'Eine alte Stimme', place: 'Altglanz · Nachtseite', music: 'mystery', projection: 'archive',
        shots: [
            shot(4.2, 'convoy', 'nico', 'Sola? Wir sind alle an Bord. Ich hab dir einen Platz freigehalten.', 'rest', 'happy', 'ping'),
            shot(3.2, 'sola', 'sola', 'Am Fenster, hoffe ich.', 'ear', 'happy'),
            shot(4.2, 'pair', 'pip', 'Mira, die Aufnahme im Turm ist älter als unsere Staffel.', 'console', 'concerned', 'scan'),
            shot(3.8, 'table', 'echo', 'Haltet durch. Ich fliege noch einmal rein.', 'rest', 'calm', 'signal'),
            shot(3.6, 'mira', 'mira', 'Nivalis. Mein erster Rettungsflug. Das war wirklich ich.', 'ear', 'concerned'),
            shot(3.6, 'launch', 'brakk', 'Zeit, dem Eisarchiv einen Besuch abzustatten.', 'rest', 'calm', 'warp')
        ]
    },
    {
        title: 'Der Zuhörer', place: 'Nivalis · Eisarchiv', music: 'danger', projection: 'core',
        shots: [
            shot(3.4, 'left', 'brakk', 'Wozu hat man hier unten jeden Funkspruch aufgehoben?', 'point', 'concerned', 'scan'),
            shot(4.5, 'pip', 'pip', 'Für den Dirigenten. Er sollte bei einem Notfall die Rettung leiten.', 'console'),
            shot(3.5, 'table', 'echo', 'Mira. Ich fliege noch einmal rein.', 'rest', 'angry', 'signal'),
            shot(4, 'mira', 'mira', 'Ich habe nie meinen eigenen Namen gerufen.', 'rest', 'concerned'),
            shot(3.8, 'sola', 'sola', 'Er setzt die Wörter neu zusammen. Über diese Antennen!', 'point', 'angry', 'ping'),
            shot(3.7, 'launch', 'mira', 'Wir schalten sie ab. Kurs auf Pelagos.', 'rest', 'calm', 'pass')
        ]
    },
    {
        title: 'Ein Lichtzeichen', place: 'Pelagos · Über dem Sturm', music: 'danger', projection: 'crater',
        shots: [
            shot(3.6, 'wide', 'pip', 'Der Störsender ist aus. Ich kriege wieder ein Bild!', 'console', 'happy', 'scan'),
            shot(3.6, 'table', 'nico', 'Sola, hörst du mich? Du hast gesagt, hier wärst du sicher.', 'rest', 'concerned', 'signal'),
            shot(4, 'sola', 'sola', 'Das bin ich nicht! Nico, zieh hoch!', 'ear', 'angry'),
            shot(4.2, 'brakk', 'brakk', 'Alle Fähren sinken in den Krater. Sie hören jetzt ihre Familien.', 'console', 'concerned', 'ping'),
            shot(4.2, 'command', 'mira', 'Er kann unsere Stimmen kopieren. Aber kann er das hier?', 'point', 'calm'),
            shot(4.1, 'launch', 'mira', 'Zweimal mit den Flügeln wackeln. Sie sollen uns folgen.', 'rest', 'calm', 'warp')
        ]
    },
    {
        title: 'Am Fenster', place: 'Vesper · Nach dem letzten Signal', music: 'epilogue', projection: 'home',
        shots: [
            shot(4.5, 'escort', 'sola', 'Neun … zehn … elf …', 'rest', 'concerned', 'pass'),
            shot(3.7, 'right', 'pip', 'Die letzte fehlt. Ich hab sie nicht mehr auf dem Schirm.', 'console', 'concerned', 'scan'),
            shot(4, 'sola', 'sola', 'Warte. Da drüben, direkt über dem Horizont!', 'point', 'happy', 'ping'),
            shot(4, 'convoy', 'nico', 'Zwölf! Wir haben eure Flügel gesehen!', 'rest', 'happy', 'pass'),
            shot(3.6, 'brakk', 'brakk', 'Zwölf. Ich zähl nie wieder irgendwas.', 'rest', 'happy'),
            shot(3.9, 'pair', 'nico', 'Mira? Sagst du noch mal was? Nur damit ich weiß, dass du es bist.'),
            shot(4.6, 'mira', 'mira', 'Rutsch ein Stück, Nico. Ich hätte auch gern einen Platz am Fenster.', 'salute', 'happy'),
            shot(5.1, 'home', null, null, 'rest', 'happy', 'warp')
        ]
    }
];
