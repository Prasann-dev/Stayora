import bengaluruImg from '../assets/cities/bengaluru.jpg';
import chennaiImg from '../assets/cities/chennai.jpg';
import delhiImg from '../assets/cities/delhi.jpg';
import ghaziabadImg from '../assets/cities/ghaziabad.jpg';
import greaterNoidaImg from '../assets/cities/greater-noida.jpg';
import gurgaonImg from '../assets/cities/gurgaon.jpg';
import hyderabadImg from '../assets/cities/hyderabad.jpg';
import mumbaiImg from '../assets/cities/mumbai.jpg';
import noidaImg from '../assets/cities/noida.jpg';
import puneImg from '../assets/cities/pune.jpg';

export const BENGALURU_AREAS = [
  'All Bengaluru',
  'Indiranagar',
  'Koramangala',
  'HSR Layout',
  'Whitefield',
  'BTM Layout',
  'Jayanagar',
  'Marathahalli',
  'Electronic City',
  'Hebbal',
];

export const STAYORA_CITIES = [
  {
    name: 'Delhi',
    tagline: 'North & South Campus hubs',
    image: delhiImg,
    areas: ['All Areas', 'Mukherjee Nagar', 'Laxmi Nagar', 'South Campus', 'Hauz Khas', 'Karol Bagh'],
  },
  {
    name: 'Noida',
    tagline: 'Sector 62 & expressway stays',
    image: noidaImg,
    areas: ['All Areas', 'Sector 62', 'Sector 18', 'Sector 126', 'Sector 15'],
  },
  {
    name: 'Greater Noida',
    tagline: 'Knowledge Park student zone',
    image: greaterNoidaImg,
    areas: ['All Areas', 'Knowledge Park II', 'Knowledge Park III', 'Alpha I', 'Pari Chowk'],
  },
  {
    name: 'Gurgaon',
    tagline: 'Cyber City & Golf Course Road',
    image: gurgaonImg,
    areas: ['All Areas', 'DLF Phase 2', 'DLF Phase 3', 'Sohna Road', 'Sector 14'],
  },
  {
    name: 'Bengaluru',
    tagline: 'Whitefield, Koramangala & Indiranagar',
    image: bengaluruImg,
    areas: [
      'All Areas',
      'Indiranagar',
      'Koramangala',
      'HSR Layout',
      'Whitefield',
      'BTM Layout',
      'Jayanagar',
      'Marathahalli',
      'Electronic City',
      'Hebbal',
    ],
  },
  {
    name: 'Mumbai',
    tagline: 'Andheri, Powai & Bandra',
    image: mumbaiImg,
    areas: ['All Areas', 'Andheri West', 'Powai', 'Bandra', 'Lower Parel', 'Vile Parle'],
  },
  {
    name: 'Pune',
    tagline: 'Hinjewadi, Kothrud & Viman Nagar',
    image: puneImg,
    areas: ['All Areas', 'Hinjewadi', 'Viman Nagar', 'Kothrud', 'Wakad', 'Koregaon Park'],
  },
  {
    name: 'Ghaziabad',
    tagline: 'Indirapuram & Kaushambi stays',
    image: ghaziabadImg,
    areas: ['All Areas', 'Indirapuram', 'Vaishali', 'Kaushambi', 'Raj Nagar'],
  },
  {
    name: 'Hyderabad',
    tagline: 'HITEC City, Madhapur & Gachibowli',
    image: hyderabadImg,
    areas: ['All Areas', 'Madhapur', 'Gachibowli', 'Kondapur', 'Kukatpally'],
  },
  {
    name: 'Chennai',
    tagline: 'OMR, Guindy & Velachery',
    image: chennaiImg,
    areas: ['All Areas', 'OMR', 'Velachery', 'Guindy', 'Adyar', 'Anna Nagar'],
  },
];

export function getAreasForCity(cityName) {
  const clean = String(cityName || '').trim().toLowerCase();
  if (!clean || clean === 'all cities') {
    return ['All Areas', ...BENGALURU_AREAS.slice(1)];
  }
  const match = STAYORA_CITIES.find(
    (c) => c.name.toLowerCase() === clean || (clean === 'bangalore' && c.name === 'Bengaluru')
  );
  return match ? match.areas : ['All Areas'];
}
