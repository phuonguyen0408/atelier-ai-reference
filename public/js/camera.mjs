import {GestureControls, handGesture} from './gesture.mjs';
import {createARRenderer} from './ar-renderer.mjs';
import {TrackingSession} from './ar-tracking.mjs';

export class CameraStudio {
  constructor({video, canvas, placeholder, onStatus, onAction, getProducts, onMirror, onMetrics, settings}) {
    Object.assign(this, {video, canvas, placeholder, onStatus, onAction, getProducts, onMirror, onMetrics, settings});
    this.stream = null;
    this.mirrored = true;
    this.gestures = false;
    this.generation = 0;
    this.renderGeneration = 0;
    this.raf = 0;
    this.visibleIds = [];
  }

  async start(facing = 'user') {
    if (this.stream || this.starting) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera yêu cầu localhost hoặc HTTPS.');
    const generation = ++this.generation;
    this.starting = true;
    this.onStatus('Đang chờ camera…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: facing}, width: {ideal: 1280}, height: {ideal: 720}},
        audio: false,
      });
      if (generation !== this.generation) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      const actualFacing = stream.getVideoTracks()[0]?.getSettings().facingMode;
      this.mirrored = (actualFacing || facing) === 'user';
      this.onMirror(this.mirrored);
      await this.video.play();
      if (generation !== this.generation) return;
      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => {
          if (this.stream === stream) this.stop('Camera đã ngắt kết nối.');
        }, {once: true});
      }
      this.placeholder.hidden = true;
      this.onStatus('Camera đang bật. Bạn có thể bật lớp thử 3D.');
    } catch (error) {
      if (generation === this.generation) {
        this.stop();
        throw error;
      }
    } finally {
      if (generation === this.generation) this.starting = false;
    }
  }

  setGestures(enabled) {
    this.gestures = enabled;
    this.controls = new GestureControls();
    this.onAction('pointer', null);
    this.onAction('armed', false);
  }

  async enableTracking() {
    if (!this.stream) throw new Error('Hãy bật camera trước.');
    if (this.tracking) return;
    const generation = ++this.renderGeneration;
    const names = {hand: 'tay', face: 'mặt', pose: 'cơ thể'};
    const issues = new Set();
    const report = message => {
      if (generation !== this.renderGeneration) return;
      issues.add(message);
      this.onStatus([...issues].join(' '));
    };
    this.tracking = new TrackingSession(kind => report('Không tải được model tracking ' + names[kind] + '. Hãy thử bật lại lớp 3D.'));
    this.controls = new GestureControls();
    this.preferredHand = null;
    this.metricStart = performance.now();
    this.metricFrames = 0;
    this.metricTracking = 0;
    this.lastVideo = -1;
    this.lastRender = 0;
    this.onStatus('Đang tải bộ render và model nhận diện…');
    this.loop();
    try {
      const renderer = await createARRenderer(this.canvas, name => report('Không tải được GLB của ' + name + '.'));
      if (generation !== this.renderGeneration) {
        renderer.dispose();
        return;
      }
      this.renderer = renderer;
      if (!issues.size) this.onStatus('Lớp 3D đã bật. Đưa vùng cần thử vào khung hình.');
    } catch {
      report('Lớp 3D cần WebGL và kết nối để tải thư viện. Camera vẫn đang bật.');
    }
  }

  loop = () => {
    if (!this.tracking || !this.stream) return;
    try {
      const now = performance.now();
      if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideo && now - this.lastRender >= 28) {
        this.lastVideo = this.video.currentTime;
        this.lastRender = now;
        const products = this.getProducts();
        const tracking = this.tracking.read(this.video, products, this.gestures, now, this.preferredHand);
        this.metricTracking += performance.now()-now;
        this.metricFrames++;
        if(now-this.metricStart>=1000) {
          this.onMetrics?.({fps:this.metricFrames*1000/(now-this.metricStart),latency:this.metricTracking/this.metricFrames});
          this.metricStart=now;this.metricTracking=0;this.metricFrames=0;
        }
        this.preferredHand = tracking.handedness ?? this.preferredHand;
        this.visibleIds = this.renderer?.render(products, tracking, this.video.videoWidth, this.video.videoHeight, now, this.settings?.()) ?? [];
        if (this.gestures) {
          const gesture = handGesture(tracking.gestureHand, tracking.gestureWorld);
          const anchor = tracking.gestureHand?.[9];
          const hand = anchor && {x: this.mirrored ? 1 - anchor.x : anchor.x, y: anchor.y};
          const wasArmed = this.controls.armed;
          const action = this.controls.update(gesture, now, hand);
          if (wasArmed !== this.controls.armed) this.onAction('armed', this.controls.armed);
          const target = this.controls.armed && ['Pointing', 'Pinch'].includes(gesture) ? tracking.gestureHand[8] : null;
          this.onAction('pointer', target);
          if (action) this.onAction(action);
        }
      }
      this.raf = requestAnimationFrame(this.loop);
    } catch {
      this.disableTracking('Tracking đã dừng do lỗi. Bạn có thể bật lại lớp 3D.');
    }
  };

  capture() {
    if (!this.stream || this.video.readyState < 2 || !this.video.videoWidth) throw new Error('Camera chưa sẵn sàng.');
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 1280 / Math.max(this.video.videoWidth, this.video.videoHeight));
    canvas.width = Math.round(this.video.videoWidth * ratio);
    canvas.height = Math.round(this.video.videoHeight * ratio);
    const context = canvas.getContext('2d');
    if (this.mirrored) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(this.video, 0, 0, canvas.width, canvas.height);
    if (this.renderer) context.drawImage(this.canvas, 0, 0, canvas.width, canvas.height);
    return {image: canvas.toDataURL('image/jpeg', .92), productIds: [...this.visibleIds]};
  }

  disableTracking(message = 'Lớp 3D đã tắt.') {
    this.renderGeneration++;
    cancelAnimationFrame(this.raf);
    this.tracking?.close();
    this.tracking = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.canvas.width = this.canvas.width;
    this.visibleIds = [];
    this.onAction('pointer', null);
    this.onAction('armed', false);
    if (message) this.onStatus(message);
  }

  stop(message = 'Camera đã tắt.') {
    this.generation++;
    this.starting = false;
    this.disableTracking('');
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.video.srcObject = null;
    this.placeholder.hidden = false;
    this.onStatus(message);
  }
}
