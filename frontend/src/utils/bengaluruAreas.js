import btmLayoutImg from '../assets/areas/btm-layout.jpg';
import electronicCityImg from '../assets/areas/electronic-city.jpg';
import hbrLayoutImg from '../assets/areas/hbr-layout.jpg';
import hebbalImg from '../assets/areas/hebbal.jpg';
import hsrLayoutImg from '../assets/areas/hsr-layout.jpg';
import indiranagarImg from '../assets/areas/indiranagar.jpg';
import jayanagarImg from '../assets/areas/jayanagar.jpg';
import koramangalaImg from '../assets/areas/koramangala.jpg';
import manyataImg from '../assets/areas/manyata-tech-park.jpg';
import marathahalliImg from '../assets/areas/marathahalli.jpg';
import nagawaraImg from '../assets/areas/nagawara.jpg';
import whitefieldImg from '../assets/areas/whitefield.jpg';

export const BENGALURU_LOCALITIES = [
  {
    name: 'Hebbal',
    tagline: 'Hebbal Lake, flyover & Bellary Road access',
    image: hebbalImg,
    coords: { lat: 13.0358, lng: 77.597 },
  },
  {
    name: 'Nagawara',
    tagline: 'Lumbini Gardens, Outer Ring Road & Veerannapalya',
    image: nagawaraImg,
    coords: { lat: 13.0446, lng: 77.621 },
  },
  {
    name: 'HBR Layout',
    tagline: 'Kalyan Nagar, Hennur & 5th Block stays',
    image: hbrLayoutImg,
    coords: { lat: 13.0332, lng: 77.6305 },
  },
  {
    name: 'Manyata Tech Park',
    tagline: 'Walkable north campus & Thanisandra corridor',
    image: manyataImg,
    coords: { lat: 13.0457, lng: 77.6199 },
  },
  {
    name: 'Marathahalli',
    tagline: 'ORR corridor, Spice Garden & Munnekollala',
    image: marathahalliImg,
    coords: { lat: 12.9569, lng: 77.7011 },
  },
  {
    name: 'Whitefield',
    tagline: 'ITPL, Brookefield & Hope Farm junction',
    image: whitefieldImg,
    coords: { lat: 12.9698, lng: 77.7499 },
  },
  {
    name: 'Koramangala',
    tagline: '4th Block, 5th Block & startup hubs',
    image: koramangalaImg,
    coords: { lat: 12.9352, lng: 77.6245 },
  },
  {
    name: 'Indiranagar',
    tagline: '100 Feet Road, CMH Road & Metro access',
    image: indiranagarImg,
    coords: { lat: 12.9719, lng: 77.6412 },
  },
  {
    name: 'BTM Layout',
    tagline: 'Madiwala Lake, 2nd Stage & Silk Board reach',
    image: btmLayoutImg,
    coords: { lat: 12.9166, lng: 77.6101 },
  },
  {
    name: 'Electronic City',
    tagline: 'Phase 1, Phase 2 & elevated expressway',
    image: electronicCityImg,
    coords: { lat: 12.8452, lng: 77.6602 },
  },
  {
    name: 'HSR Layout',
    tagline: '27th Main, Sector 1 & Agara corridor',
    image: hsrLayoutImg,
    coords: { lat: 12.9121, lng: 77.6446 },
  },
  {
    name: 'Jayanagar',
    tagline: 'Tree-lined 4th Block & South Bengaluru calm',
    image: jayanagarImg,
    coords: { lat: 12.9308, lng: 77.5838 },
  },
];

export const BENGALURU_CENTRE_COORDS = { lat: 12.9756, lng: 77.6066 };

export function getAreaCoords(areaName) {
  const clean = String(areaName || '').trim().toLowerCase();
  const match = BENGALURU_LOCALITIES.find((a) => a.name.toLowerCase() === clean);
  return match?.coords || BENGALURU_CENTRE_COORDS;
}

export const BENGALURU_AREAS = ['All Bengaluru', ...BENGALURU_LOCALITIES.map((a) => a.name)];

export const STAYORA_CITIES = [
  {
    name: 'Bengaluru',
    tagline: 'Student & working-professional stays across Bengaluru',
    image: manyataImg,
    areas: ['All Areas', ...BENGALURU_LOCALITIES.map((a) => a.name)],
  },
];

export function getAreasForCity() {
  return ['All Areas', ...BENGALURU_LOCALITIES.map((a) => a.name)];
}
