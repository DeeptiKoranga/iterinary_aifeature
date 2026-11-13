import { GAZETTEER } from "../../places/gazetteer";

const CITY_REGIONS: Record<string, string> = {
  Mussoorie: "Uttarakhand", Rishikesh: "Uttarakhand",
  Manali: "Himachal Pradesh", Shimla: "Himachal Pradesh",
  Hyderabad: "Telangana", Jaipur: "Rajasthan", Udaipur: "Rajasthan",
  Kochi: "Kerala", Munnar: "Kerala", Darjeeling: "West Bengal",
  Puducherry: "Puducherry", Bengaluru: "Karnataka", Mumbai: "Maharashtra",
  Delhi: "Delhi", Goa: "Goa",
};

const SIGHTS: Record<string, readonly string[]> = {
  Goa: [
    "Bondla Wildlife Sanctuary", "Dudhsagar Falls", "Fort Aguada", "Chapora Fort",
    "Basilica of Bom Jesus", "Se Cathedral", "Baga Beach", "Calangute Beach",
    "Anjuna Beach", "Palolem Beach", "Salim Ali Bird Sanctuary", "Cabo de Rama",
    "Reis Magos Fort", "Fontainhas, Panaji", "Mahadev Temple, Tambdi Surla",
    "Miramar Beach, Goa", "Arambol Beach", "Mandrem Beach", "Colva Beach",
    "Mangueshi Temple", "Cotigao Wildlife Sanctuary",
  ],
  Rajasthan: [
    "Sajjangarh Biological Park", "Fateh Sagar Lake", "City Palace, Udaipur",
    "Lake Pichola", "Bagore ki Haveli", "Saheliyon ki Bari", "Sajjangarh Palace",
    "Jagdish Temple, Udaipur", "Ahar Cenotaphs", "Hawa Mahal, Jaipur",
    "Amber Fort, Jaipur", "Jaisalmer Fort", "Kumbhalgarh Fort", "Chittorgarh Fort",
    "Pushkar Lake", "Ranthambore National Park", "Mehrangarh Fort, Jodhpur",
  ],
  Uttarakhand: [
    "Valley of Flowers National Park", "Nanda Devi", "Kedarnath Temple", "Badrinath Temple",
    "Nainital Lake", "Tehri Dam", "Jim Corbett National Park", "Auli, Uttarakhand",
    "Deoria Tal", "Har Ki Pauri",
  ],
  "Himachal Pradesh": [
    "Spiti Valley", "Chandratal", "Rohtang Pass", "Great Himalayan National Park",
    "Khajjiar", "Kalpa", "Key Monastery", "Prashar Lake", "Tirthan Valley", "Hatu Peak",
  ],
  Telangana: [
    "Ramappa Temple", "Thousand Pillar Temple", "Golconda Fort", "Warangal Fort",
    "Laknavaram Lake", "Pakhal Lake", "Chowmahalla Palace", "Qutb Shahi Tombs",
    "Bogatha Waterfall", "Ananthagiri Hills, Vikarabad",
  ],
  Kerala: [
    "Vembanad Lake", "Athirappilly Falls", "Periyar National Park", "Alappuzha",
    "Kumarakom", "Eravikulam National Park", "Wayanad Wildlife Sanctuary",
    "Bekal Fort", "Kovalam", "Silent Valley National Park",
  ],
  "West Bengal": [
    "Sundarbans National Park", "Victoria Memorial, Kolkata", "Bishnupur, Bankura",
    "Digha Beach", "Jaldapara National Park", "Gorumara National Park",
    "Kalimpong", "Sandakphu", "Buxa Tiger Reserve", "Shantiniketan",
  ],
  Puducherry: [
    "Promenade Beach, Puducherry", "Paradise Beach, Pondicherry", "Ousteri Lake",
    "Botanical Garden, Puducherry", "French War Memorial, Puducherry",
    "Basilica of the Sacred Heart of Jesus, Pondicherry", "Karaikal Beach",
    "Arikamedu", "Bharathi Park, Puducherry", "Manakula Vinayagar Temple",
  ],
  Karnataka: [
    "Hampi", "Mysore Palace", "Jog Falls", "Badami Cave Temples", "Gokarna, Karnataka",
    "Kudremukh", "Bandipur National Park", "Chennakeshava Temple, Belur",
    "Abbey Falls", "Pattadakal",
  ],
  Maharashtra: [
    "Ajanta Caves", "Ellora Caves", "Raigad Fort", "Shivneri Fort", "Lonavala",
    "Matheran", "Tadoba Andhari Tiger Reserve", "Kaas Plateau", "Ganpatipule",
    "Sindhudurg Fort",
  ],
  Delhi: [
    "Lotus Temple, Delhi", "Red Fort, Delhi", "Qutb Minar", "India Gate",
    "Lodhi Gardens", "Safdarjung's Tomb", "Purana Qila", "Sunder Nursery",
    "Akshardham, Delhi", "Agrasen ki Baoli",
  ],
};

/** Only exact bundled city names/full labels or region names identify a region. */
export function destinationRegion(destination: string): { name: string; places: readonly string[] } | undefined {
  const key = destination.trim().toLowerCase();
  const city = GAZETTEER.find((entry) => entry.name.toLowerCase() === key || entry.label.toLowerCase() === key);
  const name = city ? CITY_REGIONS[city.name] : Object.keys(SIGHTS).find((region) => region.toLowerCase() === key);
  return name && SIGHTS[name] ? { name, places: SIGHTS[name] } : undefined;
}
