// Still-only dependencies. Never shares a VIDEO task or renderer with the live loop.
import {attachGemstone} from './gem-shader.mjs';
const root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const weights='https://storage.googleapis.com/mediapipe-models/';
const tasks={
  hand:['HandLandmarker','hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',{numHands:2}],
  face:['FaceLandmarker','face_landmarker/face_landmarker/float16/1/face_landmarker.task',{numFaces:1}],
  pose:['PoseLandmarker','pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',{numPoses:1}],
};

export function createImageTracker() {
  const slots=new Map();let vision,closed=false;
  async function load(kind) {
    if(closed) throw Error('Phiên xử lý ảnh đã đóng.');
    if(!slots.has(kind)) {
      const promise=(async()=>{
        vision??=import(root+'/vision_bundle.mjs').then(async sdk=>({sdk,files:await sdk.FilesetResolver.forVisionTasks(root+'/wasm')}));
        const {sdk,files}=await vision;
        const [type,path,options]=tasks[kind];
        // CPU avoids competing with the WebGL renderer. detect() is the IMAGE API.
        const task=await sdk[type].createFromOptions(files,{baseOptions:{modelAssetPath:weights+path,delegate:'CPU'},runningMode:'IMAGE',...options});
        if(closed) {task.close();throw Error('Phiên xử lý ảnh đã đóng.');}
        return task;
      })().catch(error=>{slots.delete(kind);vision=undefined;throw error;});
      slots.set(kind,promise);
    }
    return slots.get(kind);
  }
  return {
    async detect(image,category) {
      const kinds=category==='ring'?['hand']:category==='bracelet'?['hand','pose']:category==='necklace'?['face','pose']:['face'];
      const started=performance.now();
      let loaded;
      try {loaded=await Promise.all(kinds.map(load));}
      catch {throw Error('Không tải được MediaPipe IMAGE. Kiểm tra kết nối mạng rồi thử lại.');}
      const ready=performance.now(),result={};
      kinds.forEach((kind,i)=>{result[kind]=loaded[i].detect(image);});
      if(category==='earrings'||category==='necklace') {
        if(result.face.faceLandmarks.length!==1) throw Error('Cần một khuôn mặt rõ trong ảnh.');
      }
      return {hands:result.hand?.landmarks??[],face:result.face?.faceLandmarks?.[0],pose:result.pose?.landmarks?.[0],
        timings:{landmarkLoadMs:ready-started,landmarkDetectionMs:performance.now()-ready}};
    },
    close() {closed=true;for(const task of slots.values())task.then(t=>t.close(),()=>{});slots.clear();},
  };
}

export async function createJewelryRenderer() {
  const [THREE,{GLTFLoader},{RoomEnvironment}]=await Promise.all([
    import('three'),import('three/addons/loaders/GLTFLoader.js'),import('three/addons/environments/RoomEnvironment.js'),
  ]);
  const canvas=document.createElement('canvas');
  let renderer;
  try {renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});}
  catch {throw Error('Thử trang sức bằng ảnh cần WebGL. Trình duyệt này chưa tạo được renderer.');}
  renderer.setPixelRatio(1);renderer.setClearColor(0,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,40);camera.position.z=8;
  const room=new RoomEnvironment(),generator=new THREE.PMREMGenerator(renderer);
  const environment=generator.fromScene(room,.04);scene.environment=environment.texture;room.dispose();generator.dispose();
  const light=new THREE.DirectionalLight(0xffefdc,2);light.position.set(2,2,4);scene.add(light);
  const loader=new GLTFLoader(),cache=new Map();let closed=false;
  const depthMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:true});
  function free(model) {
    const geometries=new Set(),materials=new Set(),textures=new Set();
    model.traverse(node=>{if(!node.isMesh)return;geometries.add(node.geometry);
      for(const material of Array.isArray(node.material)?node.material:[node.material]) {
        materials.add(material);for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
      }});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  }
  async function asset(product) {
    if(!cache.has(product.model)) {
      const promise=loader.loadAsync(product.model).then(gltf=>{
        if(closed){free(gltf.scene);throw Error('Renderer đã đóng.');}
        gltf.scene.traverse(node=>{if(node.isMesh && node.material?.name==='Atelier zirconia') {
          const old=node.material;attachGemstone(THREE,node);old.dispose();
        }});
        return gltf.scene;
      }).catch(()=>{cache.delete(product.model);throw Error('Không tải được GLB của '+product.name+'.');});
      cache.set(product.model,promise);
    }
    return cache.get(product.model);
  }
  return {
    async render(image,product,matches) {
      if(closed)throw Error('Renderer đã đóng.');
      const glbCacheHit=cache.has(product.model);
      const loadStarted=performance.now(),model=await asset(product),loaded=performance.now();
      if(closed)throw Error('Renderer đã đóng.');
      const width=image.width,height=image.height;
      if(Math.max(width,height)>renderer.capabilities.maxTextureSize)throw Error('Ảnh vượt giới hạn WebGL của thiết bị.');
      renderer.setSize(width,height,false);camera.left=-width/height;camera.right=width/height;camera.updateProjectionMatrix();
      const groups=[],proxies=[];
      try {
        for(const match of matches) {
          const group=new THREE.Group(),decoration=model.clone(true);group.add(decoration);
          if(match.mirrored) decoration.scale.x=-1;
          group.position.fromArray(match.position);group.scale.setScalar(match.size);
          if(match.basis) group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...match.basis.map(v=>new THREE.Vector3(...v))));
          else group.rotation.set(0,match.yaw??0,match.roll??0);
          if(match.occluder) {
            const {kind,radius,length,position=[0,0,0]}=match.occluder;
            const geometry=kind==='neck'?new THREE.SphereGeometry(1,24,16):new THREE.CylinderGeometry(radius,radius,length,32).rotateX(Math.PI/2);
            proxies.push(geometry);const mesh=new THREE.Mesh(geometry,depthMaterial);
            if(kind==='neck')mesh.scale.set(radius,length,radius*.65);
            mesh.position.fromArray(position);mesh.renderOrder=-1;group.add(mesh);
          }
          scene.add(group);groups.push(group);
        }
        renderer.render(scene,camera);
        if(renderer.getContext().isContextLost())throw Error('WebGL bị gián đoạn. Hãy thử lại.');
        // Never export an unchanged source when all geometry is hidden/clipped.
        const output=document.createElement('canvas');output.width=width;output.height=height;
        const context=output.getContext('2d',{willReadFrequently:true});context.drawImage(canvas,0,0);
        if(!context.getImageData(0,0,width,height).data.some((v,i)=>i%4===3&&v>10))throw Error('Không thấy trang sức sau khi dựng. Chưa tạo kết quả.');
        const rendered=performance.now();
        context.clearRect(0,0,width,height);context.drawImage(image,0,0);context.drawImage(canvas,0,0);
        const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
        if(!blob)throw Error('Không xuất được ảnh PNG.');
        output.width=output.height=1;
        return {blob,timings:{glbCacheHit,glbLoadMs:loaded-loadStarted,renderMs:rendered-loaded,exportMs:performance.now()-rendered}};
      } finally {groups.forEach(g=>scene.remove(g));proxies.forEach(g=>g.dispose());}
    },
    close() {if(closed)return;closed=true;for(const promise of cache.values())promise.then(free,()=>{});cache.clear();
      depthMaterial.dispose();environment.dispose();renderer.dispose();renderer.forceContextLoss();canvas.width=canvas.height=1;},
  };
}
