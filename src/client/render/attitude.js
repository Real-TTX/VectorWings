// Primary flight display. Local instrument coordinates span 600 × 200 texels.
const CYAN = '#68e6ff', WHITE = '#f0fcff', GOLD = '#ffc14c';
const DEG = Math.PI / 180;

function tape(ctx, speed, value, label, tint, compact) {
    const step = speed ? 5 : 1;
    const x = speed ? 0 : 600, dir = speed ? 1 : -1;
    const axis = x + dir * 178;
    ctx.fillStyle = '#12304b';
    ctx.fillRect(x + dir * 108, 4, dir * 70, 192);
    ctx.fillStyle = '#5b91b6';
    ctx.fillRect(axis, 4, dir * 2, 192);
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = speed ? 'right' : 'left';
    const pos = value / step, opacity = ctx.globalAlpha;
    for (let i = Math.max(0, Math.ceil(pos) - 6); i <= pos + 6; i++) {
        const y = 100 + (pos - i) * 16;
        const major = i % (speed ? 4 : 5) === 0;
        ctx.fillStyle = major ? '#bde7ff' : '#77b9d8';
        ctx.fillRect(axis, y - 1.5, -dir * (major ? 26 : 13), 3);
        if (major) {
            // Fade each label under the pointer and at the ends of the tape.
            const d = Math.abs(y - 100);
            ctx.globalAlpha = opacity * Math.max(0, Math.min(1, (d - 41) / 12, (96 - d) / 17));
            ctx.fillText(i * step, axis - dir * 30, y);
            ctx.globalAlpha = opacity;
        }
    }

    // The box and pointer remain stationary as the graduated tape rolls by.
    ctx.beginPath();
    ctx.moveTo(x + dir * 12, 72);
    ctx.lineTo(x + dir * 24, 60);
    ctx.lineTo(x + dir * 142, 60);
    ctx.lineTo(x + dir * 142, 85);
    ctx.lineTo(axis, 100);
    ctx.lineTo(x + dir * 142, 115);
    ctx.lineTo(x + dir * 142, 140);
    ctx.lineTo(x + dir * 12, 140);
    ctx.closePath();
    ctx.fillStyle = '#08233e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = tint;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillStyle = WHITE;
    ctx.fillText(Math.round(value), x + dir * 78, 104, 119);
    ctx.fillStyle = tint;
    ctx.font = compact ? 'bold 30px Arial, sans-serif' : 'bold 25px Arial, sans-serif';
    ctx.fillText(label, x + dir * 56, 32, 96);
    ctx.fillText(speed ? 'km/h' : 'm', x + dir * 56, 170);
}

function horizon(ctx, bank, pitch, space) {
    // Fold pitch over the poles during a loop. The horizon returns inverted
    // through the second half of a climb, then levels out at the exit.
    const roll = bank + (Math.cos(pitch) < 0 ? Math.PI : 0);
    const climb = -Math.asin(Math.sin(pitch)) / DEG;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 81, 0, 2 * Math.PI);
    ctx.clip();
    ctx.rotate(roll);
    ctx.translate(0, climb * 2.5);
    ctx.fillStyle = space ? '#253489' : '#126ac3';
    ctx.fillRect(-82, -310, 164, 310);
    ctx.fillStyle = space ? '#0c103c' : '#1c2847';
    ctx.fillRect(-82, 0, 164, 310);
    ctx.fillStyle = space ? '#4c57c5' : '#269bef';
    ctx.fillRect(-82, -32, 164, 32);
    ctx.fillStyle = space ? '#302360' : '#5a3b47';
    ctx.fillRect(-82, 0, 164, 32);
    ctx.strokeStyle = '#a5dcff4f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
        ctx.moveTo(i * 16, 0);
        ctx.lineTo(i * 210, 310);
    }
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.fillRect(-82, -2, 164, 4);
    for (let i = -90; i <= 90; i += 10) {
        if (!i || Math.abs(climb - i) > 33) continue;
        const y = -2.5 * i;
        const w = i % 20 ? 13 : 26;
        ctx.fillRect(-w, y - 1.5, w * 2, 3);
        if (w === 26) {
            ctx.fillRect(-w, y, 3, Math.sign(i) * 6);
            ctx.fillRect(w - 3, y, 3, Math.sign(i) * 6);
        }
    }
    ctx.restore();

    // Stationary aircraft reference and rotating roll index.
    ctx.beginPath();
    ctx.moveTo(-66, 0); ctx.lineTo(-33, 0); ctx.lineTo(-33, 13);
    ctx.moveTo(66, 0); ctx.lineTo(33, 0); ctx.lineTo(33, 13);
    ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#061127';
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.save();
    ctx.rotate(roll);
    ctx.beginPath();
    ctx.moveTo(0, -83); ctx.lineTo(8, -66); ctx.lineTo(-8, -66);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#74dfff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.rotate(-60 * DEG);
    for (let i = -60; i <= 60; i += 10) {
        ctx.fillRect(-2, -86, 4, i % 30 ? -6 : -12);
        ctx.rotate(10 * DEG);
    }
}

export function attitude(ctx, data) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 600, 200);
    ctx.clip();
    ctx.fillStyle = '#041226';
    ctx.fillRect(0, 0, 600, 200);
    ctx.textBaseline = 'middle';
    const { boost, brake, speed, alt, bank, pitch, space } = data;
    tape(ctx, true, speed, boost ? 'BOOST' : brake ? 'BREMSE' : 'TEMPO', boost ? '#59ffc8' : brake ? GOLD : CYAN, data.compact);
    tape(ctx, false, alt, 'HÖHE', CYAN, data.compact);
    ctx.translate(300, 100);
    horizon(ctx, bank, pitch, space);
    ctx.restore();
}
