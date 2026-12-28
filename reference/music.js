'use strict';
// 内嵌 inputs/score.csv 的 32 个半拍，让浏览器从本地文件启动时无需任何网络请求。
const fps = 24,
    hz = 48000,
    N = 192,
    unit = 2000,
    PI = Math.PI,
    tau = 2 * PI;
const notes = [57, 64, 69, 71, 72, 76, 74, 72, 53, 60, 65, 69, 72, 69, 65, 64, 55, 62, 67, 69, 71, 74, 72, 71, 52, 59, 64, 67, 71, 67, 64, 59];
const active = [true, true, true];
// 逐采样的乐谱位置。月盘在下一拍前四帧平滑蓄力，峰值仍精确对准鼓点。
const ease=t=>t*t*(3-2*t);
const score=(f,on=active)=>{
 const d=f%12, h=f%6, i=Math.floor(f/6)%notes.length;
 const amp=d<8?1-ease(d/8):ease((d-8)/4);
 const pitch=notes[i]+(notes[(i+1)%32]-notes[i])*ease(h/6);
 return {radius:84+(on[0]?20*amp:0),crest:on[1]?(pitch-52)*.85:0,spark:on[2]?Math.exp(-h/1.8):0};
};
// 随机序列每次从相同种子开始。删除一轨不改变其余轨的增益或起点。
function synth(on = active) {
    const pcm = new Int16Array(N * unit);
    let rng = 47,
        prior = 0;
    for (let i = 0; i < pcm.length; i++) {
        const f = i / unit,
            k = (f % 12) / fps,
            u = (f % 6) / fps;
        const hz0 = 440 * 2 ** ((notes[Math.floor(f / 6)] - 69) / 12);
        let val = 0;
        if (on[0]) val += .44 * Math.sin(tau * (48 * k + 3.4 * (1 - Math.exp(-k * 27)))) * Math.exp(-13 * k);
        if (on[1]) {
            const p = tau * hz0 * u;
            val += (.30 * Math.sin(p) + .08 * Math.sin(2 * p) + .026 * Math.sin(3 * p)) * Math.min(1, u * 220) * Math.exp(-u * 9) * Math.min(1, (.25 - u) * 150)
        }
        if (on[2]) {
            rng = rng * 16807 % 2147483647;
            const z = rng / 2147483647 - .5;
            val += .105 * (z - prior) * Math.exp(-u * 48);
            prior = z
        }
        pcm[i] = Math.round(Math.max(-1, Math.min(val, 1)) * 30000)
    }
    return pcm
}


