// Edit this file to change the advice shown on the Tips & Safety tab.
// "winter" sections appear only with the Snow theme.
const SOS = [
  ["112", "All emergencies"],
  ["108", "Ambulance (many states)"],
  ["1363", "Tourist helpline"],
  ["1091", "Women helpline"]
];
const GROUP_TIPS = {
  Individual:{t:"🧍 Solo Traveller", l:["Send your daily plan and hotel details to someone you trust.","Keep an emergency contact on your lock screen.","Prefer registered taxis and arrive at new places in daylight."]},
  Couple:{t:"💑 Travelling as a Couple", l:["Each carry your own ID, some cash and the hotel address.","Check the hotel's ID requirements before booking.","Agree on a meeting point in case phones lose signal."]},
  Family:{t:"👨‍👩‍👧 Travelling with Family", l:["Give each child a card with a parent's phone number and the hotel name.","Plan slower days with rest and food breaks, especially for children and seniors.","Ask a doctor before travel about children, seniors or anyone with a health condition.","Check for room heating and easy access when booking."]},
  Friends:{t:"🤝 Travelling with Friends", l:["Agree on a budget and how to split expenses before leaving.","Name one person to hold bookings, with copies shared to all.","Use a buddy system and do not leave anyone alone at night.","Share live location in your group chat."]},
  Others:{t:"👥 Group Travel", l:["Choose a group leader and keep a list of everyone's emergency contacts.","Do a head count before each departure.","Collect medical conditions and allergies privately from members."]}
};
const TIPS = [
  {t:"🩺 Medical", l:[
    "Carry prescription medicines in your hand bag, with a few spare days' supply and a copy of the prescription.",
    "Pack a small first-aid kit: bandages, antiseptic, ORS, and the fever, pain, motion-sickness and stomach remedies your doctor or pharmacist advises.",
    "If you have asthma, heart trouble, diabetes or are pregnant, speak to a doctor before travelling.",
    "Drink water regularly, even when you do not feel thirsty.",
    "Breathlessness at rest, chest pain, confusion or a severe headache need medical help immediately."]},
  {t:"💳 Financial", l:[
    "Carry some cash; card machines and UPI can fail where the network is weak.",
    "Keep money in two separate places.",
    "Confirm rates and what is included before hiring taxis, snow gear or activities, and ask for a receipt.",
    "Check cancellation and refund rules for hotels and tickets, and consider travel insurance.",
    "Never share an OTP or UPI PIN. In India, report online fraud on 1930."]},
  {t:"🧴 Personal Care", l:[
    "Use sunscreen and sunglasses; snow reflects strong sunlight.",
    "Apply moisturiser and lip balm often.",
    "Dress in layers: thermal, fleece, then a wind and water resistant jacket.",
    "Change out of wet socks and gloves quickly."]},
  {t:"❄️ Winter & Road Safety", winter:true, l:[
    "Ask police or your hotel about road status each morning. Snow and black ice can bring sudden restrictions.",
    "Use an experienced local driver in snow and start back well before dark.",
    "Keep warm layers, water, snacks and a charged power bank in the vehicle in case of traffic jams.",
    "Watch for numb or pale fingers and toes, or uncontrolled shivering. Get indoors and seek help.",
    "Never sleep in a closed room with a coal or wood heater burning, or in a parked car with the engine on and exhaust blocked."]},
  {t:"🛡️ General Safety", l:[
    "Share your itinerary and hotel address with family.",
    "Save offline maps and screenshot tickets and bookings.",
    "Keep a photocopy of your ID separate from the original.",
    "Choose registered operators for adventure activities and wear the safety gear.",
    "Stay away from river edges and unmarked slopes."]},
  {t:"🌱 Responsible Travel", l:[
    "Carry your litter back and avoid single-use plastic.",
    "Respect temples, local customs and ask before photographing people."]},
  {t:"🕒 Day Before You Leave", l:[
    "Check the weather forecast and road advisories.",
    "Charge phone and power bank. Keep the power bank in cabin or hand luggage if flying.",
    "Verify ID, tickets and hotel confirmation."]}
];
