'use strict';
let f = 48,
    audio, source, raf, anchor, revision = 0,
    exporting = false;
const ids = ['kick', 'keys', 'hat'];
const emptyMessage = '请至少选择一个声部。';
const message = text => $('msg').textContent = text;

// 实时预览按实际回调耗时调整绘制负担。暂停和定位始终回到全分辨率。
let playbackWidth=1920,checkFrom=0,intervals=0;
function scalePreview(width) {
    if(canvas.width!==width){
        canvas.width=width;
        canvas.height=width*9/16;
    }
}
function show(exact=f) {
    if (!source) scalePreview(1920);
    draw(exact);
    $('scrub').value = f;
    $('clock').textContent = (f / fps).toFixed(2) + ' / 8.00 s';
    $('read').textContent = '帧 ' + f + '　月盘半径 ' + score(f).radius.toFixed(1) + ' px';
    $('scrub').setAttribute('aria-valuetext', '第 ' + f + ' 帧');
    $('glyph').setAttribute('d', source ? 'M4 3h6v18H4ZM14 3h6v18h-6Z' : 'M4 2v20l17-10Z');
    const label = source ? '暂停' : f === N - 1 ? '重播' : '播放';
    $('play').setAttribute('aria-label', label);
    $('play').title = label;
}

function stop() {
    revision++;
    cancelAnimationFrame(raf);
    if (source) {
        source.stop();
        source.disconnect();
        source = null
    }
}

function seek(i) {
    if (exporting) return;
    stop();
    f = Math.max(0, Math.min(N - 1, Math.round(i)));
    show();
}
// 以音频时间为基准。慢设备允许预览跳过画面，但离线导出总是逐帧生成。
function tick(time) {
    if (!source) return;
    if (time) {
        if (!checkFrom) checkFrom=time;
        else if (++intervals===6) {
            const average=(time-checkFrom)/intervals;
            const floor=canvas.clientWidth<660?768:960;
            if(average>26 && playbackWidth>floor) {
                playbackWidth=Math.max(floor,Math.floor(playbackWidth*Math.sqrt(18/average)/16)*16);
                scalePreview(playbackWidth);
            }
            intervals=0;
            checkFrom=time;
        }
    }
    const exact=Math.max(0,(audio.currentTime-anchor)*fps);
    const target=Math.floor(exact);
    if (target >= N) {
        seek(N - 1);
        return
    }
    if (f !== target) {
        f = target;
        show(exact)
    } else draw(exact);
    raf = requestAnimationFrame(tick)
}
$('play').onclick = async () => {
    if (source) {
        seek(f);
        return
    }
    if (!active.some(Boolean)) {
        message(emptyMessage);
        return
    }
    const turn = ++revision;
    try {
        if (!audio) audio = new AudioContext();
        await audio.resume();
        if (turn !== revision) return;
        if (f === N - 1) f = 0;
        const song = synth(),
            buf = audio.createBuffer(1, song.length, hz);
        buf.copyToChannel(Float32Array.from(song, s => s / 32768), 0);
        source = audio.createBufferSource();
        source.buffer = buf;
        source.connect(audio.destination);
        const now = audio.currentTime;
        anchor = now - f / fps;
        checkFrom=0;
        intervals=0;
        scalePreview(playbackWidth);
        source.start(now, f / fps);
        message('');
        show();
        tick()
    } catch (e) {
        stop();
        message('音频未能启动，请检查浏览器的声音权限。');
        show()
    }
};
ids.forEach((id, i) => $(id).onchange = () => {
    active[i] = $(id).checked;
    seek(f);
    message(active.some(Boolean) ? '' : emptyMessage)
});
$('prev').onclick = () => seek(f - 1);
$('next').onclick = () => seek(f + 1);
$('reset').onclick = () => {
    active.fill(true);
    ids.forEach(id => $(id).checked = true);
    message('');
    seek(0)
};
$('scrub').oninput = e => seek(+e.target.value);
$('save').onclick = async () => {
    stop();
    show();
    if (!active.some(Boolean)) {
        message(emptyMessage);
        return
    }
    const tracks = active.slice();
    const name = '夜航-' + (tracks.every(Boolean) ? '全轨' : tracks.map((v, i) => v ? ['低鼓', '电琴', '沙锤'][i] : '').join('')) + '.avi';
    const lock = value => {
        exporting = value;
        document.querySelectorAll('button,input').forEach(el => el.disabled = value)
    };
    lock(true);
    try {
        const raw = await avi(tracks, i => message('正在合成 ' + i + ' / ' + N + ' 帧'));
        const file = new Blob([raw], {
            type: 'video/x-msvideo'
        });
        const url = URL.createObjectURL(file),
            a = document.createElement('a');
        a.download = name;
        a.href = url;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        message('已生成 ' + name + '，共 192 帧。')
    } catch (e) {
        message('视频合成失败，请复位后重试。')
    } finally {
        lock(false);
        show()
    }
};
document.addEventListener('visibilitychange', () => {
    if (document.hidden && !exporting) seek(f)
});
document.querySelectorAll('button,input').forEach(e=>e.disabled=true);
ready.then(()=>{
    draw=makePainter(canvas);
    show();
    document.querySelectorAll('button,input').forEach(e=>e.disabled=false)
}).catch(e=>{console.error(e);message("无法初始化，请用启用 WebGL 2 的 Edge 打开。")});
