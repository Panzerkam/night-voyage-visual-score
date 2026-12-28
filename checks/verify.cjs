// Read the two exported AVIs without accessing the web page or its code.
const fs = require('node:fs'),
    path = require('node:path'),
    {
        spawnSync
    } = require('node:child_process'),
    assert = require('node:assert/strict');
const args=process.argv.slice(2);
const allMixes=args.includes('--all-mixes');
const [fullPath, offPath, decoder = 'ffmpeg'] = args.filter(t=>t!=='--all-mixes');
if (!fullPath || !offPath) throw new Error('node checks/verify.cjs full.avi no-kick.avi [ffmpeg] [--all-mixes]');
const tool = spawnSync(decoder, ['-version'], {
    windowsHide: true,
    encoding: 'utf8'
});
if (tool.status !== 0) throw new Error("FFmpeg unavailable");
console.log('Node', process.version, tool.stdout.split(/\r?\n/)[0].split(' Copyright')[0]);

function decode(file, params) {
    const cmd = spawnSync(decoder, ['-hide_banner', '-v', 'error', '-xerror', '-i', path.resolve(file), ...params, 'pipe:1'], {
        maxBuffer: 12 * 1024 * 1024,
        windowsHide: true
    });
    assert.equal(cmd.status, 0, cmd.stderr?.toString() || 'FFmpeg inaccessible');
    return cmd.stdout
}

function inspect(name) {
    const buf = fs.readFileSync(path.resolve(name));
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
    assert.equal(buf.readUInt32LE(4) + 8, buf.length);
    assert.equal(buf.toString('ascii', 8, 12),'AVI ');
    const avih = buf.indexOf('avih') + 8;
    assert.ok(avih >= 20, 'missing AVI header');
    assert.equal(buf.readUInt32LE(avih + 16), 192);
    assert.equal(buf.readUInt32LE(avih), 41667);
    assert.equal(buf.readUInt32LE(avih + 32), 960);
    assert.equal(buf.readUInt32LE(avih + 36), 540);
    const info = spawnSync(decoder, ['-hide_banner', '-i', path.resolve(name), '-f', 'null', '-'], {
        encoding: 'utf8',
        windowsHide: true
    });
    assert.equal(info.status, 0);
    assert.match(info.stderr, /Video: mjpeg.*960x540.*24 fps/);
    assert.match(info.stderr, /Audio: pcm_s16le.*48000 Hz, mono/);
    const pcm = decode(name, ['-map', '0:a:0', '-f', 's16le']);
    const rows = decode(name, ['-map', '0:v:0', '-vf', 'crop=960:4:0:168', '-vsync', '0', '-pix_fmt', 'rgb24', '-f', 'rawvideo']);
    assert.equal(rows.length, 192 * 4 * 960 * 3);
    assert.equal(pcm.length, 384000 * 2);
    console.log('PASS MJPEG 960x540 24fps frames=192 | PCM16 mono 48000Hz samples=384000');
    // The red disc crosses the centre row. Reject a stuck moon between beats.
    function measure(frame) {
        const red = x => {
            const i = ((frame * 4 + 1) * 960 + x) * 3;
            // Separate the luminous disc from the darker, warm halo after 4:2:0 chroma subsampling.
            return .299*rows[i] + .587*rows[i+1] + .114*rows[i+2] > 160 && rows[i] > rows[i+2]
        };
        let l = 657,
            r = 657;
        while (l > 0 && red(l)) l--;
        while (r < 960 && red(r)) r++;
        assert.ok(Math.abs((r+l+1)/2 - 657) <= 1, 'disc centre frame '+frame);
        return (r - l - 1) / 2;
    }
    const seq = Array.from({
        length: 192
    }, (_, i) => measure(i));
    console.log('radii frames 47..49:', seq.slice(47, 50).join(', '));
    return {seq, pcm};
}

// Use the written score, independently of the player's embedded pitch array.
const [header, ...lines] = fs.readFileSync(path.join(__dirname, '../inputs/score.csv'), 'utf8')
    .trim().split(/\r?\n/);
assert.equal(header, 'step,bar,beat,start_frame,start_sample,kick,piano_midi,shaker');
assert.equal(lines.length, 32);
const expectedKick = new Float64Array(24000);
const accompaniment = new Float64Array(384000);
const keys = new Float64Array(384000);
const tau = 2 * Math.PI;
for (let j = 0; j < 24000; j++) {
    const t = j / 48000;
    expectedKick[j] = 13200 * Math.exp(-13*t) *
        Math.sin(tau * (48*t - 3.4*Math.expm1(-27*t)));
}
let state = 47, last = 0;
lines.forEach((line, i) => {
    const [step,bar,beat,frame,offset,kick,midi,hat] = line.split(',').map(Number);
    assert.deepEqual([step,bar,beat,frame,offset,kick,hat],
        [i,1+Math.floor(i/8),1+(i%8)/2,6*i,12000*i,1-i%2,1]);
    assert.ok(Number.isInteger(midi) && midi >= 0 && midi <= 127);
    const angular = tau * 440 * Math.pow(2, (midi-69)/12);
    for (let j = 0; j < 12000; j++) {
        const u = j/48000, p = angular*u;
        const env = Math.min(1,220*u,150*(.25-u))*Math.exp(-9*u);
        const piano = env * (9000*Math.sin(p)+2400*Math.sin(2*p)+780*Math.sin(3*p));
        state = (16807 * state) % 2147483647;
        const noise = state/2147483647 - .5;
        keys[offset+j] = piano;
        accompaniment[offset+j] = piano + 3150*(noise-last)*Math.exp(-48*u);
        last = noise;
    }
});

// Independent samples of the specified 8-frame decay / 4-frame rise.
const curve = [104,103.140625,100.875,97.671875,94,90.328125,87.125,84.859375,84,87.125,94,100.875];
function geometry(seq, muted) {
    for (let f=0; f<192; f++) {
        const expected = muted ? 84 : curve[f%12];
        if (Math.abs(seq[f]-expected)>1)
            throw Error('disc mismatch frame '+f+' got '+seq[f]+' expected '+expected);
        if (!muted && f%12===0 && seq[f] <= Math.max(seq[(f+191)%192],seq[(f+1)%192]))
            throw Error('disc peak mismatch frame '+f);
    }
}

// PCM is quantized only after mixing. Subtracting two rounded files can cost one unit.
function timing(full, off) {
    let peak = 0, backing = 0;
    for (let i=0;i<384000;i++) {
        const m = off.readInt16LE(2*i), a = full.readInt16LE(2*i);
        const err = Math.abs(a-m-expectedKick[i%24000]);
        const rest = Math.abs(m-accompaniment[i]);
        if (err>1.000001) throw Error('kick mismatch at sample '+i+' frame '+Math.floor(i/2000));
        if (rest>1.000001) throw Error('piano/shaker mismatch at sample '+i+' frame '+Math.floor(i/2000));
        peak=Math.max(peak,err);
        backing=Math.max(backing,rest);
    }
    console.log('PASS 384000 aligned samples | peak residual (PCM units): kick',
        peak.toFixed(6),'piano+shaker',backing.toFixed(6));
}

function windows(pcm, seq) {
    const data = [];
    // Compare short windows at all beats. Keep a separate energy floor for the remaining tracks.
    for (let k = 0; k < 16; k++) {
        let re = 0,
            im = 0,
            power = 0;
        for (let j = 0; j < 4800; j++) {
            const x = pcm.readInt16LE((24000 * k + j) * 2) / 32768,
                phase = 2 * Math.PI * j / 800;
            re += x * Math.cos(phase);
            im += x * Math.sin(phase);
            power += x * x
        }
        data.push({
            beat: k + 1,
            frame: 12 * k,
            radius: seq[12 * k],
            level: 2 * Math.hypot(re, im) / 4800,
            rms: Math.sqrt(power / 4800)
        })
    }
    return data
}
const a = inspect(fullPath), b = inspect(offPath);
geometry(a.seq,false);
geometry(b.seq,true);
timing(a.pcm,b.pcm);
const full = windows(a.pcm,a.seq), off = windows(b.pcm,b.seq);
for (const track of [full,off]) {
    console.log('Frame 48', JSON.stringify(track[4]));
    for (const key of ['level','radius','rms'])
        console.log(key, Math.min(...track.map(t=>t[key])),Math.max(...track.map(t=>t[key])));
}
for (let i=0;i<16;i++) {
    assert.ok(full[i].level>.04 && off[i].level<.01 && off[i].rms>.05, 'audio levels beat '+(i+1));
}

if (allMixes) {
    for (const mask of [1,2,4,3,5]) {
        const track = inspect(path.join(path.dirname(fullPath),'mix-'+mask+'.avi'));
        geometry(track.seq, !(mask&1));
        let peak=0;
        for (let i=0;i<384000;i++) {
            const target=((mask&1)?expectedKick[i%24000]:0)
                         +((mask&2)?keys[i]:0)
                         +((mask&4)?accompaniment[i]-keys[i]:0);
            const err=Math.abs(target-track.pcm.readInt16LE(2*i));
            if(err>1.000001) throw Error('mix '+mask+' mismatch at sample '+i);
            peak=Math.max(peak,err);
        }
        console.log('PASS mix',mask,'peak residual (PCM units)',peak.toFixed(6));
    }
    console.log('PASS 7 track combinations with audio, frame counts and disc radii');
}

// Run the same tests on in-memory negative controls. Neither input file is modified.
function rotate(pcm, bytes) {
    return Buffer.concat([pcm.subarray(bytes),pcm.subarray(0,bytes)]);
}
function reject(label, fn, pattern) {
    assert.throws(fn, pattern);
    console.log('REJECTED', label);
}
for (const [label, start] of [['early',4000],['late',a.pcm.length-4000]]) {
    reject('audio one frame '+label, () => timing(rotate(a.pcm,start),rotate(b.pcm,start)), /kick mismatch/);
}
reject('video one frame early',()=>geometry([...a.seq.slice(1),a.seq[0]],false),/disc/);
reject('muted audio with full moon',()=>geometry(a.seq,true),/disc/);
reject('full audio on muted export',()=>timing(a.pcm,a.pcm),/kick/);
reject('muted entire mix',()=>timing(a.pcm,Buffer.alloc(b.pcm.length)),/mismatch/);
reject('both backing tracks shifted, kick on time',()=>{
    const shifted=rotate(b.pcm,4000), mixed=Buffer.alloc(b.pcm.length);
    for(let i=0;i<mixed.length;i+=2)
        mixed.writeInt16LE(a.pcm.readInt16LE(i)-b.pcm.readInt16LE(i)+shifted.readInt16LE(i),i);
    timing(mixed,shifted);
},/piano\/shaker/);
console.log('PASS 16 beat windows, 192 frames per file, 7 negative controls.');
