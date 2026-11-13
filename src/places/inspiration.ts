import { GAZETTEER } from "./gazetteer";

// shortcut: bundled destinations have named ideas; add verified entries as coverage grows.
const PLACES: Record<string, readonly [string, string, string]> = {
  Mussoorie: ["Mussoorie Wildlife Sanctuary", "Lal Tibba", "Kempty Falls"],
  Goa: ["Bondla Wildlife Sanctuary", "Dudhsagar Falls", "Fort Aguada"],
  Hyderabad: ["Nehru Zoological Park", "Bhongir Fort", "Charminar"],
  Jaipur: ["Nahargarh Biological Park", "Nahargarh Fort", "Amber Fort"],
  Manali: ["Manali Sanctuary", "Solang Valley", "Hidimba Devi Temple"],
  Rishikesh: ["Rajaji National Park", "Shivpuri, Uttarakhand", "Triveni Ghat"],
  Udaipur: ["Sajjangarh Biological Park", "Fateh Sagar Lake", "City Palace, Udaipur"],
  Kochi: ["Mangalavanam Bird Sanctuary", "Vypin", "Fort Kochi"],
  Munnar: ["Eravikulam National Park", "Anamudi", "Mattupetty Dam"],
  Darjeeling: ["Padmaja Naidu Himalayan Zoological Park", "Tiger Hill, Darjeeling", "Darjeeling Himalayan Railway"],
  Shimla: ["Himalayan Nature Park", "Jakhu", "The Ridge, Shimla"],
  Puducherry: ["Ousteri Lake", "Paradise Beach, Pondicherry", "French Quarter, Pondicherry"],
  Bengaluru: ["Bannerghatta National Park", "Nandi Hills, India", "Bangalore Palace"],
  Mumbai: ["Sanjay Gandhi National Park", "Elephanta Island", "Gateway of India"],
  Delhi: ["Okhla Bird Sanctuary", "Mehrauli Archaeological Park", "Humayun's Tomb"],
};

export function inspirationPlaces(destination: string): readonly string[] | undefined {
  const name = destination.trim().toLowerCase();
  const entry = GAZETTEER.find((place) => place.name.toLowerCase() === name || place.label.toLowerCase() === name);
  return entry ? PLACES[entry.name] : undefined;
}
