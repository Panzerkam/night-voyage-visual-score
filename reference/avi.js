'use strict';
// RIFF 长度不包含分块头。偶数对齐填充不计入分块长度。
const ascii = s => new TextEncoder().encode(s);

function join(...arrays) {
    const res = new Uint8Array(arrays.reduce((a, b) => a + b.byteLength, 0));
    let at = 0;
    for (let p of arrays) {
        res.set(p, at);
        at += p.byteLength
    }
    return res
}
const u32 = (...nums) => {
    let b = new Uint8Array(4 * nums.length),
        d = new DataView(b.buffer);
    nums.forEach((v, i) => d.setUint32(4 * i, v, true));
    return b
};

function chunk(id, ...parts) {
    let len = parts.reduce((a, b) => a + b.byteLength, 0);
    return join(ascii(id), u32(len), ...parts, new Uint8Array(len & 1))
}

function bytes(data) {
    const raw = atob(data),
        out = new Uint8Array(raw.length);
    for (let i = 0; i < out.length; i++) out[i] = raw.charCodeAt(i);
    return out
}
async function avi(on, progress) {
    const surface = document.createElement("canvas");
    surface.width = 960;
    surface.height = 540;
    const render = makePainter(surface);
    const pcm = new Uint8Array(synth(on).buffer),
        streams = [],
        index = [];
    let at = 4,
        max = 0;

    function push(id, data) {
        const packed = chunk(id, data);
        index.push(join(ascii(id), u32(16, at, data.length)));
        at += packed.length;
        streams.push(packed)
    }
    try {
    for (let f = 0; f < N; f++) {
        if (f % 8 === 0) {
            progress(f);
            await new Promise(ok => setTimeout(ok, 0))
        }
        render(f, on);
        const jpg = bytes(surface.toDataURL('image/jpeg', .96).split(',')[1]);
        max = Math.max(max, jpg.length);
        push('00dc', jpg);
        push('01wb', pcm.subarray(f * 4000, (f + 1) * 4000))
    }
    } finally {
        surface.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext();
    }
    // MJPEG 每帧均可独立解码，音轨按 2000 个 16 位采样与每幅图交织。
    const w = 960,
        h = 540,
        pic = chunk('LIST', ascii('strl'), chunk('strh', ascii('vidsMJPG'), u32(0, 0, 0, 1, fps, 0, N, max, -1, 0, 0, w + 65536 * h)), chunk('strf', u32(40, w, h, 1 + 24 * 65536), ascii('MJPG'), u32(w * h * 3, 0, 0, 0, 0)));
    const aud = chunk('LIST', ascii('strl'), chunk('strh', ascii('auds'), u32(0, 0, 0, 0, 2, hz * 2, 0, N * unit, 4000, -1, 2, 0, 0)), chunk('strf', u32(65537, hz, hz * 2, 2 + 16 * 65536)));
    const head = chunk('LIST', ascii('hdrl'), chunk('avih', u32(Math.round(1e6 / fps), max * fps + hz * 2, 0, 16 + 256, N, 0, 2, max, w, h, 0, 0, 0, 0)), pic, aud);
    return chunk('RIFF', ascii('AVI '), head, chunk('LIST', ascii('movi'), ...streams), chunk('idx1', ...index))
}


