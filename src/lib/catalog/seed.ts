import type { Fiber, IntendedUse, Product, Texture } from './types';

// Illustrative development inventory. Seed the same identifiers in Supabase for integration tests.
interface Seed {
  slug: string; name: string; variety: string; origin: string; region: string;
  flavor: string; description: string; sweetness: number; tanginess: number;
  fiber: Fiber; texture: Texture; uses: IntendedUse[]; seasonMonths: number[];
  price: number;
}

const varieties: Seed[] = [
  {
    slug: 'alphonso', name: 'Alphonso', variety: 'Hapus', origin: 'Ratnagiri', region: 'Maharashtra',
    flavor: 'Rich, fragrant and buttery.', description: 'Slice into an Alphonso and the first thing you notice is its perfume. Beneath the golden skin is deep orange flesh with a silky finish.',
    sweetness: 5, tanginess: 2, fiber: 'Smooth', texture: 'Creamy', uses: ['Eating fresh','Desserts','Gifting'], seasonMonths: [3,4,5,6], price: 850,
  }, {
    slug: 'kesar', name: 'Kesar', variety: 'Gir Kesar', origin: 'Gir', region: 'Gujarat',
    flavor: 'Floral, mellow and honey-sweet.', description: 'Named for its saffron-coloured flesh, Kesar has a rounded sweetness that comes through beautifully in aamras and chilled mango shakes.',
    sweetness: 5, tanginess: 1, fiber: 'Smooth', texture: 'Creamy', uses: ['Eating fresh','Shakes','Desserts','Gifting'], seasonMonths: [4,5,6,7], price: 680,
  }, {
    slug: 'banganapalli', name: 'Banganapalli', variety: 'Benishan', origin: 'Nandyal', region: 'Andhra Pradesh',
    flavor: 'Clean, gently sweet and firm.', description: 'An elongated mango with generous cheeks, pale golden flesh and a clean bite. Cut thick slices for a breakfast platter or summer salad.',
    sweetness: 4, tanginess: 2, fiber: 'Smooth', texture: 'Firm', uses: ['Eating fresh','Gifting'], seasonMonths: [4,5,6], price: 490,
  }, {
    slug: 'dasheri', name: 'Dasheri', variety: 'Dashehari', origin: 'Malihabad', region: 'Uttar Pradesh',
    flavor: 'Honeyed, juicy and aromatic.', description: 'Slender and intensely fragrant, this North Indian favourite has bright flesh and a soft, juicy bite. Serve it chilled on a warm afternoon.',
    sweetness: 5, tanginess: 1, fiber: 'Light fibre', texture: 'Juicy', uses: ['Eating fresh','Shakes'], seasonMonths: [6,7], price: 560,
  }, {
    slug: 'langra', name: 'Langra', variety: 'Banarasi Langra', origin: 'Varanasi', region: 'Uttar Pradesh',
    flavor: 'Citrusy, fragrant and sweet.', description: 'Green skin can linger even when a Langra is ripe. Inside, golden flesh carries a sweet citrus edge that makes each mouthful lively.',
    sweetness: 4, tanginess: 3, fiber: 'Light fibre', texture: 'Juicy', uses: ['Eating fresh','Shakes'], seasonMonths: [6,7,8], price: 590,
  }, {
    slug: 'totapuri', name: 'Totapuri', variety: 'Bangalora', origin: 'Kolar', region: 'Karnataka',
    flavor: 'Bright, tart and crisp.', description: 'Easy to recognise by its curved, beak-like tip, Totapuri brings bright acidity and firm flesh to chutneys and salads. Unripe fruit suits pickling.',
    sweetness: 2, tanginess: 5, fiber: 'Light fibre', texture: 'Firm', uses: ['Pickles','Eating fresh'], seasonMonths: [5,6,7], price: 360,
  }, {
    slug: 'mallika', name: 'Mallika', variety: 'Mallika', origin: 'Bengaluru Rural', region: 'Karnataka',
    flavor: 'Silky with notes of citrus.', description: 'A cross of Neelum and Dasheri, Mallika combines a fine texture with a fragrant citrus finish. Let its aroma develop before slicing.',
    sweetness: 4, tanginess: 3, fiber: 'Smooth', texture: 'Creamy', uses: ['Eating fresh','Desserts'], seasonMonths: [6,7], price: 620,
  }, {
    slug: 'himayat', name: 'Himayat', variety: 'Imam Pasand', origin: 'Sangareddy', region: 'Telangana',
    flavor: 'Delicate, buttery and fragrant.', description: 'Also known as Imam Pasand, Himayat has a delicate fragrance, yielding flesh and a lingering sweetness. Enjoy it simply, a spoonful at a time.',
    sweetness: 5, tanginess: 2, fiber: 'Smooth', texture: 'Creamy', uses: ['Eating fresh','Gifting','Desserts'], seasonMonths: [5,6,7], price: 940,
  },
];

const storage = 'Once ripe, refrigerate whole mangoes and enjoy them within a few days. Cover and chill cut fruit promptly.';
const ripening = 'Rest unripe fruit at room temperature away from direct sun. A fruity aroma near the stem and a gentle yield are good signs of ripeness.';
export const developmentProducts: Product[] = varieties.map(({ price, ...v }, i) => {
  const suffix = String(i + 1).padStart(12, '0');
  const image = '/images/' + v.slug + '.webp';
  return {
    ...v, id: 'a1000000-0000-4000-8000-' + suffix, image, images: [image, '/images/' + v.slug + '-detail.webp'], storage, ripening,
    featured: i < 4,
    variants: [1, 3].map((kg, j) => ({
      id: 'a3000000-0000-4000-800' + j + '-' + suffix,
      weightGrams: 1000 * kg, label: kg + ' kg', pricePaise: (j === 0 ? price : price * 3 - 80) * 100,
      stock: (i === 7 && j === 1) ? 0 : 12 + (i * 7 + j * 3) % 19,
    })),
  };
});
