// Geometry only: IMAGE landmarks in unmirrored source coordinates. No camera state.
export const jewelryCategories = ['ring', 'bracelet', 'necklace', 'earrings'];
export const fingers = {thumb:[2,3,4], index:[5,6,7], middle:[9,10,11], ring:[13,14,15], pinky:[17,18,19]};
// Other catalog SKUs reuse these meshes as placeholders; do not promise their design.
const calibrated = {r01:'/models/aureole.glb', r02:'/models/eclat.glb', b01:'/models/sol.glb',
  n01:'/models/lune.glb', e01:'/models/perle.glb'};
export const supportedJewelry = product => Boolean(product && jewelryCategories.includes(product.category) && calibrated[product.id] === product.model);
const add = (a,b) => a.map((n,i)=>n+b[i]);
const sub = (a,b) => a.map((n,i)=>n-b[i]);
const mul = (a,s) => a.map(n=>n*s);
const dot = (a,b) => a.reduce((s,n,i)=>s+n*b[i],0);
const len = a => Math.hypot(...a);
const unit = a => len(a)>1e-6 ? mul(a,1/len(a)) : null;
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const mid = (a,b) => mul(add(a,b),.5);
function fail(message) { throw new Error(message); }

function point(list, index, aspect, confidence=false) {
  const p=list?.[index];
  // Hand/Face tasks do not populate per-point visibility/presence (often zero).
  // Only Pose provides meaningful confidence fields; do not treat defaults as occlusion.
  if (!p || ![p.x,p.y,p.z??0].every(Number.isFinite) || (confidence&&((p.visibility??1)<.6 || (p.presence??1)<.6)) ||
      p.x<0 || p.x>1 || p.y<0 || p.y>1) return null;
  return [(2*p.x-1)*aspect,1-2*p.y,-2*(p.z??0)*aspect];
}
function need(list,indices,aspect,message,confidence=false) {
  const points=indices.map(i=>point(list,i,aspect,confidence));
  if(points.some(p=>!p)) fail(message);
  return points;
}
function handFrame(frame, options, aspect) {
  const hands=(frame.hands??[]).filter(h=>h?.length===21).sort((a,b)=>a[0].x-b[0].x);
  const hand=hands[options.hand==='right-image'?hands.length-1:0];
  if(!hand) fail('Không thấy bàn tay. Chọn ảnh tay rõ, không bị cắt và không che ngón.');
  const [wrist,index,middle,pinky]=need(hand,[0,5,9,17],aspect,'Chưa đủ mốc bàn tay.');
  if(len(sub(index,pinky))<.035) fail('Bàn tay quá nhỏ hoặc nhìn nghiêng. Chọn ảnh rõ bàn tay hơn.');
  return {hand,wrist,index,middle,pinky};
}
function tubeBasis(axis,span,palm) {
  const z=unit(axis);
  let y=z && unit(cross(z,span));
  if(!y) fail('Không ước lượng được góc trang sức từ ảnh này.');
  if(y[2]<0) y=mul(y,-1);
  // Visible palm means the dorsal gemstone faces away from the viewer.
  if(palm) y=mul(y,-1);
  return [cross(y,z),y,z];
}
function ring(frame,options,aspect) {
  const {hand,index,middle,pinky}=handFrame(frame,options,aspect);
  const indices=fingers[options.finger??'ring'];
  if(!indices) fail('Chọn ngón tay hợp lệ.');
  const [base,pip,dip]=need(hand,indices,aspect,'Ngón đã chọn bị che hoặc nằm ngoài ảnh.');
  const axis=sub(pip,base), next=sub(dip,pip);
  if(!unit(axis)||!unit(next)||dot(unit(axis),unit(next))<.50 || Math.hypot(axis[0],axis[1])/len(axis)<.35)
    fail('Ngón đang gập hoặc hướng thẳng vào ống kính; chưa thể đặt nhẫn tin cậy.');
  const neighbors={index:[9],middle:[5,13],ring:[9,17],pinky:[13],thumb:[5]}[options.finger??'ring'];
  const spacing=neighbors.map(i=>point(hand,i,aspect)).filter(Boolean).map(p=>len(sub(p,base)));
  if(!spacing.length) fail('Thiếu mốc ngón lân cận để ước lượng đường kính.');
  const diameter=Math.min(spacing.reduce((a,b)=>a+b)/spacing.length*.65,len(axis)*.68);
  if(diameter<.008) fail('Ngón tay quá nhỏ trong ảnh.');
  const position=add(base,mul(axis,.28)); position[2]=0;
  return [{position,size:diameter/.876,basis:tubeBasis(axis,sub(pinky,index),options.surface==='palm'),
    occluder:{kind:'finger',radius:.435,length:1.65}}];
}
function bracelet(frame,options,aspect) {
  const {wrist,index,pinky}=handFrame(frame,options,aspect);
  const palmWidth=len(sub(index,pinky));
  const arms=[[13,15],[14,16]].map(ids=>ids.map(i=>point(frame.pose,i,aspect,true)))
    .filter(a=>a.every(Boolean)).sort((a,b)=>Math.hypot(a[1][0]-wrist[0],a[1][1]-wrist[1])-Math.hypot(b[1][0]-wrist[0],b[1][1]-wrist[1]));
  const arm=arms[0];
  if(!arm || Math.hypot(arm[1][0]-wrist[0],arm[1][1]-wrist[1])>palmWidth*.55)
    fail('Chưa thấy cẳng tay nối với bàn tay đã chọn. Ảnh cần rõ khuỷu tay và cổ tay.');
  const axis=sub(arm[1],arm[0]);
  if(len(axis)<palmWidth*.7 || Math.hypot(axis[0],axis[1])/len(axis)<.35)
    fail('Cẳng tay quá ngắn hoặc hướng vào ống kính; chưa thể đặt vòng tay.');
  // Pose and hand z have different origins. Only use pose deltas, never their absolute z.
  const basis=tubeBasis(axis,sub(pinky,index),options.surface==='palm');
  const size=palmWidth*.66/1.106;
  const position=add(wrist,mul(unit(axis),-size*.16));position[2]=0;
  return [{position,size,basis,occluder:{kind:'wrist',radius:.445,length:1.6}}];
}
function faceGeometry(frame,aspect) {
  const [a,b,chin,nose]=need(frame.face,[234,454,152,1],aspect,'Không thấy rõ một khuôn mặt. Chọn ảnh chân dung đủ sáng.');
  const [left,right]=a[0]<b[0]?[a,b]:[b,a];
  const across=sub(right,left),width=Math.hypot(across[0],across[1]);
  if(width<.045) fail('Khuôn mặt quá nhỏ trong ảnh.');
  const turn=(nose[0]-mid(left,right)[0])/width;
  return {left,right,chin,nose,width,turn,across};
}
function necklace(frame,options,aspect) {
  const face=faceGeometry(frame,aspect);
  if(!options.clearNeckline) fail('Chỉ tiếp tục khi cổ và đường dây không bị tóc hoặc áo che. Chưa có phân đoạn tóc/vải.');
  if(Math.abs(face.turn)>.28) fail('Đầu xoay quá nhiều. Dây chuyền hiện hỗ trợ chính diện hoặc xoay nhẹ.');
  const shoulders=need(frame.pose,[11,12],aspect,'Cần thấy rõ cả hai vai để đặt dây chuyền.',true).sort((a,b)=>a[0]-b[0]);
  const across=sub(shoulders[1],shoulders[0]),width=Math.hypot(across[0],across[1]);
  if(width<face.width*1.1 || width>face.width*5) fail('Tỉ lệ vai/mặt chưa đáng tin cậy. Chọn ảnh rõ phần thân trên.');
  const x=unit(across),z=unit(cross(x,[0,1,0]));
  if(!z || z[2]<.65) fail('Thân người xoay quá nhiều để đặt dây chuyền.');
  const y=cross(z,x),center=mid(...shoulders),size=width*.48;
  const position=[center[0],(center[1]+face.chin[1])*.5-.14*size,0];
  return [{position,size,basis:[x,y,z],occluder:{kind:'neck',radius:face.width*.28/size,
    position:[0,.24,0],length:.32}}];
}
function earrings(frame,options,aspect) {
  const face=faceGeometry(frame,aspect);
  const sides=options.ears==='left'?['left']:options.ears==='right'?['right']:['left','right'];
  return sides.map(side=>{
    const anchor=options.anchors?.[side];
    if(!anchor) fail('Đánh dấu dái tai nhìn thấy trên ảnh gốc. Không chọn tai bị tóc che.');
    const p=point([anchor],0,aspect);
    const edge=face[side];
    if(!p || Math.abs(p[0]-edge[0])>face.width*.24 || p[1]>edge[1]+face.width*.24 ||
        p[1]<face.chin[1]-face.width*.05 || (side==='left'?p[0]>edge[0]+face.width*.015:p[0]<edge[0]-face.width*.015))
      fail('Điểm đánh dấu không nằm gần vùng dái tai nhìn thấy. Không đặt lên má hoặc quai hàm.');
    if((side==='left' && face.turn<-.22)||(side==='right' && face.turn>.22))
      fail('Tai đã chọn nằm phía khuất khi quay đầu. Chỉ chọn tai đang nhìn thấy.');
    const roll=Math.atan2(face.across[1],face.across[0]);
    return {position:[p[0],p[1],0],size:face.width*.29,roll,yaw:face.turn,
      mirrored:side==='right',occluder:null};
  });
}
const adapters={ring,bracelet,necklace,earrings};
export function jewelryBindings(category,frame,options={},aspect=1) {
  if(!Number.isFinite(aspect)||aspect<=0||!adapters[category]) fail('Nhóm trang sức hoặc tỉ lệ ảnh không hợp lệ.');
  return adapters[category](frame,options,aspect);
}
