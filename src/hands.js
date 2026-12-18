import {createTracker} from './handPose.js';

const errors = {
  NotAllowedError:'未获得相机权限。可在浏览器地址栏中允许相机，或直接用鼠标和触屏。',
  NotFoundError:'没有找到相机，仍可用鼠标或触屏。',
  NotReadableError:'相机暂时无法读取，请检查是否被其他应用占用。',
  SecurityError:'此浏览器无法使用相机。可用系统浏览器打开链接，或直接在屏幕上画圈。',
  AbortError:'相机连接中断，可以重新开启。',
  OverconstrainedError:'相机不支持当前画面尺寸，请改用鼠标或触屏。'
};

// Calling this function alone never starts the camera or loads MediaPipe.
export function createHands({onFrame=()=>{},onStatus=()=>{}}={}) {
  const video = document.createElement('video');
  video.setAttribute('playsinline','');
  video.autoplay = video.playsInline = video.muted = true;
  let active;

  function finish(s, message) {
    if (!s || s !== active) return;
    active = null;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    s.worker?.terminate();
    s.stream?.getTracks().forEach(track=>track.stop());
    video.pause();
    video.srcObject = null;
    s.model?.close();
    s.running?.();
    onFrame([],{heart:false,spread:0});
    onStatus(message?'error':'off',message || '相机已关闭');
  }

  function stop() { finish(active); }
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && active?.stream) stop();
  });

  function results(s,{landmarks,worldLandmarks},time) {
    if (active !== s) return;
    clearTimeout(s.timer);
    s.busy = false;
    const {hands,meta} = s.track(landmarks,time,video.videoWidth/video.videoHeight,worldLandmarks);
    onFrame(hands,meta);
  }

  function ready(s,worker) {
    if (active !== s) return;
    clearTimeout(s.timer);
    s.busy = false;
    const mobile = matchMedia('(pointer:coarse)').matches;
    const interval = 1000/(worker ? (mobile ? 16 : 23) : (mobile ? 10 : 14));
    let last = -Infinity, frame = -1;
    function pump(time) {
      if (active !== s) return;
      s.raf = requestAnimationFrame(pump);
      if (s.busy || time-last < interval-1 || video.readyState < 2 ||
          frame === video.currentTime || !video.videoWidth) return;
      last=time;
      frame=video.currentTime;
      s.busy = true;
      if (worker) {
        // No frame queue: on slow devices skip old frames rather than delay a gesture.
        s.timer = setTimeout(()=>fallback(s),5500);
        createImageBitmap(video).then(image=>{
          if (active!==s || worker!==s.worker) { image.close(); return; }
          try { worker.postMessage({image,time},[image]); }
          catch { image.close(); fallback(s); }
        }).catch(()=>fallback(s));
      } else {
        let detected;
        try { detected=s.model.detectForVideo(video,time); }
        catch { finish(s,'手势识别暂时不可用，请重新开启相机或改用触屏。'); return; }
        results(s,detected,time);
      }
    }
    s.raf = requestAnimationFrame(pump);
    if (s.running) {
      onStatus('ready','已开启手势，试试张开手掌');
      s.running();
      s.running = null;
    }
  }

  async function fallback(s) {
    if (active !== s || s.fallback) return;
    s.fallback = true;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    s.worker?.terminate();
    s.worker = null;
    s.timer = setTimeout(()=>finish(s,'模型加载超时，请检查网络或直接在屏幕上画圈。'),60000);
    try {
      const {loadModel} = await import('./handModel.js');
      if (active !== s) return;
      const model = await loadModel();
      if (active !== s) { model.close(); return; }
      s.model = model;
      ready(s,null);
    } catch {
      finish(s,'无法加载手势模型，请使用新版浏览器，或继续用触屏和鼠标。');
    }
  }

  function setup(s) {
    if (typeof Worker==='undefined' || typeof createImageBitmap==='undefined' ||
        typeof OffscreenCanvas==='undefined') { fallback(s); return; }
    try {
      const worker = s.worker = new Worker(new URL('./handWorker.js',import.meta.url),
        {type:'module',name:'SnowWish hands'});
      s.timer = setTimeout(()=>fallback(s),45000);
      worker.onerror = e=>{ e.preventDefault(); fallback(s); };
      worker.onmessage = ({data})=>{
        if (active!==s || s.worker!==worker) return;
        if (data.ready) ready(s,worker);
        else if (data.landmarks) results(s,data,data.time);
        else fallback(s);
      };
    } catch { fallback(s); }
  }

  async function start() {
    if (active) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      onStatus('error',errors.SecurityError);
      return;
    }
    const s = active = {track:createTracker()};
    onStatus('starting','正在请求相机权限…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},
          height:{ideal:480},frameRate:{ideal:24,max:30}}
      });
      if (active !== s || document.hidden) {
        stream.getTracks().forEach(t=>t.stop());
        finish(s); return;
      }
      s.stream = stream;
      for (const track of stream.getTracks()) {
        track.addEventListener('ended',()=>finish(s,errors.AbortError),{once:true});
      }
      onStatus('starting','首次开启需下载手势模型，画面仅在本机处理…');
      s.timer = setTimeout(()=>finish(s,errors.NotReadableError),10000);
      video.srcObject = stream;
      await video.play();
      clearTimeout(s.timer);
      if (active !== s) return;
      await new Promise(resolve=>{s.running=resolve; setup(s);});
    } catch (e) {
      finish(s,errors[e.name] || '暂时无法打开相机，可以继续用触屏和鼠标。');
    }
  }
  return {start,stop,video};
}
