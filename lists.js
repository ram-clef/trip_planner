// Edit this file to change the suggested checklists. Each entry is [item, quantity].
const SNOW_LIST = [
  ["🧥 Warm Clothing", [["Winter jacket","1"],["Thermal innerwear top","1"],["Thermal innerwear bottom","1"],["Fleece jacket","1"],["Jeans / trousers","2"],["Full-sleeve T-shirts","2"],["Hoodie","1"],["Underwear","5–6"],["Nightwear","1 set"]]],
  ["🧤 Winter Accessories", [["Woollen cap","1"],["Winter gloves","1 pair"],["Woollen socks","2 pairs"],["Neck warmer","1"],["Sunglasses","1"]]],
  ["👟 Footwear", [["Shoes with good grip","1 pair"],["Waterproof snow boots (buy or rent)","1 pair"],["Regular socks","5–6 pairs"]]],
  ["🧴 Personal Essentials", [["Sunscreen SPF 50","1"],["Moisturiser","1"],["Lip balm","1"],["Personal medicines","As needed"],["Toothbrush and toothpaste","1 set"],["Hand sanitiser","1"],["Tissues / wet wipes","1 pack"]]],
  ["🎒 Travel Essentials", [["Phone charger","1"],["Power bank (10,000–20,000 mAh)","1"],["Earphones","1"],["ID proof","1"],["Hotel booking confirmation","1"],["Travel tickets","1 set"],["Small backpack","1"]]]
];
const GENERAL_LIST = [
  ["👕 Clothing", [["Daily outfits","As needed"],["Underwear and socks","5–6"],["Nightwear","1 set"],["Comfortable shoes","1 pair"]]],
  ["🧴 Personal Essentials", [["Toothbrush and toothpaste","1 set"],["Sunscreen","1"],["Personal medicines","As needed"],["Hand sanitiser","1"]]],
  ["🎒 Travel Essentials", [["ID proof","1"],["Phone charger","1"],["Power bank","1"],["Travel tickets","1 set"],["Small backpack","1"]]]
];
const TYPE_EXTRAS = {
  hills:["⛰️ Hill Station Items", [["Light jacket or sweater","1–2"],["Comfortable walking shoes","1 pair"],["Umbrella or raincoat","1"],["Motion sickness remedy advised by a pharmacist","As needed"],["Water bottle","1"]]],
  beach:["🏖️ Beach Items", [["Swimwear","1–2"],["Flip-flops","1 pair"],["Quick-dry towel","1"],["Hat","1"]]],
  forest:["🌲 Nature Items", [["Insect repellent","1"],["Rain jacket","1"],["Grip shoes","1 pair"],["Torch","1"]]],
  desert:["🏜️ Desert Items", [["Scarf or cap","1"],["Water bottle","2"],["Sunglasses","1"],["Warm layer for night","1"]]]
};
const AGE_EXTRAS = {
  Child:["🧸 Child Care", [["Extra warm / spare clothes","2 sets"],["Child medicines advised by doctor","As needed"],["Favourite snacks","As needed"],["Comfort toy or activity","1"],["ID card with parent phone number","1"]]],
  Senior:["🧓 Senior Care", [["Regular medicines with spare days","As needed"],["Copy of prescriptions and medical history","1"],["Spectacles / hearing aid spares","As needed"],["Walking support if used","1"]]]
};
const SHARED_LISTS = {
  Couple:["💑 Couple Shared Items", [["Hotel booking confirmation","1"],["Camera or tripod","1"],["First-aid kit","1"],["Shared power bank","1"]]],
  Family:["👨‍👩‍👧 Family Shared Items", [["All tickets and booking copies","1 set"],["ID proofs of all members","1 set"],["Family first-aid kit","1"],["Snacks and water bottles","As needed"],["Extension board / multi-plug","1"]]],
  Friends:["🤝 Group Shared Items", [["Booking confirmations","1 set"],["First-aid kit","1"],["Bluetooth speaker","1"],["Playing cards / games","1"],["Extension board / multi-plug","1"]]],
  Others:["📦 Group Shared Items", [["Booking confirmations","1 set"],["First-aid kit","1"],["Member contact list","1"],["Extension board / multi-plug","1"]]]
};
