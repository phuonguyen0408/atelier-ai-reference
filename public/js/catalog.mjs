import {merchandise} from './merchandise.mjs';

// Single source of truth shared by browser and server; demo data only.
export const categories = {all:'Tất cả',ring:'Nhẫn',necklace:'Dây chuyền',bracelet:'Vòng tay',earrings:'Bông tai',clothing:'Quần áo'};
const inventory = [
 // NHẪN
 {id:'r01',name:'Auréole',category:'ring',price:690000,description:'Nhẫn vàng dáng mảnh, thanh lịch với bề mặt mận bóng. Mặt rộng 3mm, khối lượng nhẹ nhàng.',tags:['tối giản','đi làm','hẹn hò','thanh lịch'],color:'#c6a165',model:null},
 {id:'r02',name:'Éclat',category:'ring',price:950000,description:'Nhẫn điểm đá sáng cho tiệc tối. Có hạt zirconia CZ lớn ở chính giữa, chân kim loại bạc.',tags:['sang trọng','tiệc','hẹn hò','lấp lánh'],color:'#d4d1cc',model:null},
 {id:'r03',name:'Luminé',category:'ring',price:1190000,description:'Nhẫn hôn thê vàng trắng 14K với kim cương nhân tạo 0.5 carat. Dáng cổ điển Solitaire.',tags:['đám cưới','sang trọng','thanh lịch','lấp lánh'],color:'#f5f5f0',model:null},
 {id:'r04',name:'Obsidienne',category:'ring',price:580000,description:'Nhẫn bạc 925 với đá obsidian đen bóng. Dáng hiện đại, hợp với phong cách alternative.',tags:['hiện đại','indie','hằng ngày','mạnh mẽ'],color:'#2a2a2a',model:null},
 {id:'r05',name:'Rubis Passion',category:'ring',price:1450000,description:'Nhẫn vàng 18K với đá ruby tự nhiên nhỏ bao quanh. Rực rỡ và quý phái.',tags:['sang trọng','tiệc','lấp lánh','đặc biệt'],color:'#8b1a3f',model:null},
 
 // DÂY CHUYỀN
 {id:'n01',name:'Lune',category:'necklace',price:790000,description:'Dây chuyền bạc mặt tròn tinh tế. Mặt đường kính 15mm, dây dài 42cm. Dáng tối giản thanh lịch.',tags:['tối giản','đi làm','hẹn hò','thanh lịch'],color:'#c6a165',model:null},
 {id:'n02',name:'Étoile',category:'necklace',price:650000,description:'Dây chuyền bạc 925 với mặt sao nhỏ. Tinh tế, phù hợp với mọi lứa tuổi.',tags:['tối giản','hằng ngày','đi làm','kỳ diệu'],color:'#d4d1cc',model:null},
 {id:'n03',name:'Soleil',category:'necklace',price:890000,description:'Dây chuyền vàng 14K với mặt hình mặt trời phóng to. Nổi bật và sáng bóng.',tags:['sang trọng','tiệc','lấp lánh','nhiệt tình'],color:'#ffd700',model:null},
 {id:'n04',name:'Océan',category:'necklace',price:720000,description:'Dây chuyền bạc với mặt giọt nước xanh biển. Trang nhã và mộng mơ.',tags:['thanh lịch','hẹn hò','indie','mộng mơ'],color:'#20b2aa',model:null},
 {id:'n05',name:'Diamant',category:'necklace',price:1280000,description:'Dây chuyền vàng trắng với 3 viên kim cương nhân tạo. Sang trọng cho buổi tiệc.',tags:['sang trọng','tiệc','đám cưới','lấp lánh'],color:'#f5f5f0',model:null},
 
 // VÒNG TAY
 {id:'b01',name:'Sol',category:'bracelet',price:590000,description:'Vòng tay kim loại mảnh vàng champagne. Mặt gập hình sóng, dáy có thể điều chỉnh.',tags:['tối giản','đi làm','hằng ngày','thanh lịch'],color:'#c6a165',model:null},
 {id:'b02',name:'Flux',category:'bracelet',price:720000,description:'Vòng tay bạc 925 với hạt bead tròn nhôm đơn giản. Có thể phối nhiều chiếc.',tags:['hiện đại','indie','hằng ngày','modular'],color:'#d4d1cc',model:null},
 {id:'b03',name:'Corail',category:'bracelet',price:650000,description:'Vòng tay thép không gỉ với sơn màu coral rực rỡ. Dáng thể thao, mạnh mẽ.',tags:['thể thao','hiện đại','hằng ngày','mạnh mẽ'],color:'#ff7f50',model:null},
 {id:'b04',name:'Céleste',category:'bracelet',price:980000,description:'Vòng tay vàng 14K với 7 viên opal nhỏ. Mộng mơ, ánh sáng opal rất đẹp.',tags:['sang trọng','kỳ diệu','mộng mơ','tiệc'],color:'#e0d4c4',model:null},
 {id:'b05',name:'Forge',category:'bracelet',price:540000,description:'Vòng tay bạc hiện đại kiểu cuff sâu. Dáng công nghiệp, phù hợp với indie style.',tags:['indie','hiện đại','mạnh mẽ','alternative'],color:'#808080',model:null},
 
 // BÔNG TAI
 {id:'e01',name:'Perle',category:'earrings',price:490000,description:'Bông tai bạc dáng giọt thanh lịch. Có ngọc trai giả kiểu vintage.',tags:['sang trọng','tiệc','hẹn hò','thanh lịch'],color:'#d4d1cc',model:null},
 {id:'e02',name:'Fleur',category:'earrings',price:620000,description:'Bông tai vàng dáng hoa nhỏ. Tinh tế, phù hợp với lối trang điểm nhẹ nhàng.',tags:['thanh lịch','hễn hò','kỳ diệu','tối giản'],color:'#c6a165',model:null},
 {id:'e03',name:'Prisme',category:'earrings',price:780000,description:'Bông tai bạc với 2 khối acrylic rainbow. Hiện đại, nổi bật và vui tươi.',tags:['hiện đại','indie','vui tươi','cá tính'],color:'#ff69b4',model:null},
 {id:'e04',name:'Crescent',category:'earrings',price:710000,description:'Bông tai vàng kiểu lưỡi liềm thanh lịch. Dáng tối giản nhưng hấp dẫn.',tags:['thanh lịch','tối giản','đi làm','hằng ngày'],color:'#ffd700',model:null},
 {id:'e05',name:'Iris',category:'earrings',price:850000,description:'Bông tai bạc kiểu hoa iris phức tạp. Sang trọng cho những dịp đặc biệt.',tags:['sang trọng','tiệc','cá tính','lấp lánh'],color:'#4b0082',model:null},
 
 // QUẦN ÁO
 {id:'c01',name:'Linen Studio',category:'clothing',price:450000,description:'Áo sơ mi màu kem từ vải linen tự nhiên. Mềm mại, thích hợp để mix & match.',tags:['đi làm','tối giản','hằng ngày','thanh lịch'],color:'#e2cdb4',vtonCategory:'tops',sizes:['S','M','L','XL'],model:null},
 {id:'c02',name:'Noir Evening',category:'clothing',price:890000,description:'Váy đen dáng dài sang trọng với chi tiết xếp li tinh tế. Phù hợp cho dạo phố hay tiệc nhẹ.',tags:['tiệc','sang trọng','hẹn hò','thanh lịch'],color:'#353333',vtonCategory:'one-pieces',sizes:['S','M','L'],model:null},
 {id:'c03',name:'Everyday Tailor',category:'clothing',price:520000,description:'Quần suông màu nâu taupe từ twill. Vừa vặn thoải mái, dáy có thể điều chỉnh.',tags:['đi làm','tối giản','hằng ngày','thanh lịch'],color:'#927661',vtonCategory:'bottoms',sizes:['S','M','L','XL'],model:null},
 {id:'c04',name:'Crème Comfort',category:'clothing',price:380000,description:'Áo thun cotton 100% màu kem basic. Nhẹ nhàng, thích hợp để layer hoặc mặc một mình.',tags:['hằng ngày','tối giản','mạnh mẽ','casual'],color:'#f5f5f0',vtonCategory:'tops',sizes:['S','M','L','XL','XXL'],model:null},
 {id:'c05',name:'Denim Classic',category:'clothing',price:620000,description:'Quần jeans xanh indigo dáng slim fit. Chất liệu durable, phù hợp với mọi lứa tuổi.',tags:['hằng ngày','casual','đi làm','hiện đại'],color:'#1e3a5f',vtonCategory:'bottoms',sizes:['S','M','L','XL'],model:null},
 {id:'c06',name:'Silk Elegance',category:'clothing',price:1150000,description:'Áo lụa tuyết tích từ silk nguyên chất. Mềm mại, có độ bóng tự nhiên, phù hợp với tiệc.',tags:['tiệc','sang trọng','hẹn hò','thanh lịch'],color:'#8b7d6b',vtonCategory:'tops',sizes:['S','M','L'],model:null},
 {id:'c07',name:'Casual Canvas',category:'clothing',price:480000,description:'Quần short canvas khaki giản dị. Phù hợp cho mùa hè, dạo phố, hoặc du lịch.',tags:['casual','hằng ngày','mùa hè','thể thao'],color:'#c9a876',vtonCategory:'bottoms',sizes:['S','M','L','XL'],model:null}
];
// The original contact sheet has eight fixed tiles; catalog ordering is unrelated.
// Contact sheet tile 2 shows a sun pendant (Soleil), not the round pendant on Lune.
const originalArtwork = {r01:0, r02:1, n03:2, b01:3, e01:4, c01:5, c02:6, c03:7};
const garmentImages = {c04:'/images/products/c04.jpg', c05:'/images/products/c05.jpg',
  c06:'/images/products/c06.jpg', c07:'/images/products/c07.jpg'};
export const products = inventory.map(product => {
  const {stock, sizes, ...details} = merchandise[product.id];
  const variants = sizes.map((size, index) => ({
    id: String(index + 1),
    sku: 'ATL-' + product.id.toUpperCase() + '-' + String(index + 1).padStart(2, '0'),
    size,
    stock: stock[index],
  }));
  return {...product, ...details, sizes, variants,
    imageIndex:originalArtwork[product.id] ?? null, image:garmentImages[product.id] ?? null};
});
export const getProduct = id => products.find(p=>p.id===id);
export const money = n => new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(n);

export function getVariant(product, variantId) {
  if (!product) return undefined;
  if (variantId === undefined) return product.variants[0];
  return product.variants.find(variant => variant.id === variantId);
}

export function getCartLine(key) {
  const [id, variantId, ...extra] = key.split(':');
  if (extra.length) return undefined;
  const product = getProduct(id);
  const variant = getVariant(product, variantId);
  if (variant) return {product, variant};
}

export function cartKey(product, variant) {
  return getVariant(product)?.id === variant.id ? product.id : product.id + ':' + variant.id;
}
