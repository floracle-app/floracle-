// scripts/seed-plants.mjs
//
// Builds src/data/plants.json: ~200 common plants, each with a free-to-use
// photo found on iNaturalist.
//
// Run from the front-end project root:   node scripts/seed-plants.mjs
// Needs Node 18+ (built-in fetch). Takes ~5-8 minutes (1 request/second, on purpose).
// Safe to stop and re-run: results are cached in scripts/.plants-cache.json.
//
// PHOTO LICENSES: only cc0 / cc-by / cc-by-sa photos are kept, because the app is
// planned to launch commercially. CC BY and CC BY-SA require showing credit, so every
// plant stores photo_credit - show it somewhere (e.g. Settings > Photo credits).
//
// CARE RANGES: iNaturalist has none, so each plant gets a PRESET by category.
// They are rough defaults, not plant-specific science. Edit PRESETS to taste.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const API = "https://api.inaturalist.org/v1";
const OUT = "src/data/plants.json";
const CACHE = "scripts/.plants-cache.json";
const ALLOWED_LICENSES = new Set(["cc0", "cc-by", "cc-by-sa"]);
const DELAY_MS = 1100;

// soil moisture %, air temp C, light lux
export const PRESETS = {
  tropical:    { min_soil_moist: 25, max_soil_moist: 65, min_temp: 15, max_temp: 32, min_light_lux: 2500,  max_light_lux: 30000 },
  vine:        { min_soil_moist: 20, max_soil_moist: 60, min_temp: 12, max_temp: 30, min_light_lux: 800,   max_light_lux: 20000 },
  hardy:       { min_soil_moist: 10, max_soil_moist: 45, min_temp: 10, max_temp: 35, min_light_lux: 500,   max_light_lux: 15000 },
  fern:        { min_soil_moist: 40, max_soil_moist: 75, min_temp: 12, max_temp: 28, min_light_lux: 1000,  max_light_lux: 12000 },
  succulent:   { min_soil_moist: 5,  max_soil_moist: 30, min_temp: 10, max_temp: 35, min_light_lux: 10000, max_light_lux: 60000 },
  cactus:      { min_soil_moist: 5,  max_soil_moist: 25, min_temp: 10, max_temp: 38, min_light_lux: 15000, max_light_lux: 70000 },
  palm:        { min_soil_moist: 25, max_soil_moist: 60, min_temp: 13, max_temp: 32, min_light_lux: 5000,  max_light_lux: 30000 },
  tree:        { min_soil_moist: 25, max_soil_moist: 60, min_temp: 13, max_temp: 30, min_light_lux: 5000,  max_light_lux: 40000 },
  flowering:   { min_soil_moist: 30, max_soil_moist: 65, min_temp: 13, max_temp: 28, min_light_lux: 5000,  max_light_lux: 40000 },
  herb:        { min_soil_moist: 30, max_soil_moist: 60, min_temp: 10, max_temp: 30, min_light_lux: 15000, max_light_lux: 60000 },
  veg:         { min_soil_moist: 40, max_soil_moist: 75, min_temp: 12, max_temp: 35, min_light_lux: 30000, max_light_lux: 100000 },
  carnivorous: { min_soil_moist: 60, max_soil_moist: 90, min_temp: 5,  max_temp: 35, min_light_lux: 20000, max_light_lux: 80000 },
};

// [common name, scientific name, category]
export const PLANTS = [
  // Aroids and tropical foliage
  ["Monstera", "Monstera deliciosa", "tropical"],
  ["Swiss cheese vine", "Monstera adansonii", "vine"],
  ["Golden pothos", "Epipremnum aureum", "vine"],
  ["Heartleaf philodendron", "Philodendron hederaceum", "vine"],
  ["Philodendron gloriosum", "Philodendron gloriosum", "tropical"],
  ["Split-leaf philodendron", "Thaumatophyllum bipinnatifidum", "tropical"],
  ["Peace lily", "Spathiphyllum wallisii", "tropical"],
  ["Chinese evergreen", "Aglaonema commutatum", "tropical"],
  ["Dumb cane", "Dieffenbachia seguine", "tropical"],
  ["Arrowhead plant", "Syngonium podophyllum", "vine"],
  ["Anthurium", "Anthurium andraeanum", "flowering"],
  ["Elephant ear", "Alocasia macrorrhizos", "tropical"],
  ["Alocasia Amazonica", "Alocasia lowii", "tropical"],
  ["Taro", "Colocasia esculenta", "tropical"],
  ["Caladium", "Caladium bicolor", "tropical"],
  ["ZZ plant", "Zamioculcas zamiifolia", "hardy"],
  ["Snake plant", "Dracaena trifasciata", "hardy"],
  ["Cast iron plant", "Aspidistra elatior", "hardy"],
  ["Spider plant", "Chlorophytum comosum", "hardy"],
  ["Prayer plant", "Maranta leuconeura", "tropical"],
  ["Calathea orbifolia", "Goeppertia orbifolia", "tropical"],
  ["Rattlesnake plant", "Goeppertia insignis", "tropical"],
  ["Zebra plant (Calathea)", "Goeppertia zebrina", "tropical"],
  ["Stromanthe", "Stromanthe sanguinea", "tropical"],
  ["Never never plant", "Ctenanthe setosa", "tropical"],
  ["Nerve plant", "Fittonia albivenis", "tropical"],
  ["Polka dot plant", "Hypoestes phyllostachya", "tropical"],
  ["Coleus", "Coleus scutellarioides", "tropical"],
  ["Chinese money plant", "Pilea peperomioides", "tropical"],
  ["Watermelon peperomia", "Peperomia argyreia", "tropical"],
  ["Baby rubber plant", "Peperomia obtusifolia", "tropical"],
  ["Radiator plant", "Peperomia caperata", "tropical"],
  ["Sensitive plant", "Mimosa pudica", "tropical"],
  ["Purple shamrock", "Oxalis triangularis", "tropical"],
  ["Strawberry begonia", "Saxifraga stolonifera", "tropical"],
  ["Baby's tears", "Soleirolia soleirolii", "tropical"],
  ["Spike moss", "Selaginella kraussiana", "fern"],
  ["Moses-in-the-cradle", "Tradescantia spathacea", "tropical"],
  ["Ti plant", "Cordyline fruticosa", "tropical"],
  ["Bird of paradise", "Strelitzia reginae", "tropical"],
  ["White bird of paradise", "Strelitzia nicolai", "tropical"],
  ["Dwarf banana", "Musa acuminata", "tropical"],
  ["Pineapple", "Ananas comosus", "tropical"],
  ["Guzmania", "Guzmania lingulata", "tropical"],
  ["Urn plant", "Aechmea fasciata", "tropical"],
  ["Air plant", "Tillandsia ionantha", "tropical"],

  // Ferns
  ["Boston fern", "Nephrolepis exaltata", "fern"],
  ["Kimberly queen fern", "Nephrolepis obliterata", "fern"],
  ["Bird's nest fern", "Asplenium nidus", "fern"],
  ["Maidenhair fern", "Adiantum raddianum", "fern"],
  ["Staghorn fern", "Platycerium bifurcatum", "fern"],
  ["Button fern", "Pellaea rotundifolia", "fern"],
  ["Rabbit's foot fern", "Davallia fejeensis", "fern"],
  ["Ribbon fern", "Pteris cretica", "fern"],
  ["Asparagus fern", "Asparagus setaceus", "fern"],
  ["Foxtail fern", "Asparagus densiflorus", "fern"],

  // Vines and trailing plants
  ["English ivy", "Hedera helix", "vine"],
  ["Wandering jew", "Tradescantia zebrina", "vine"],
  ["Purple heart", "Tradescantia pallida", "vine"],
  ["Wax plant", "Hoya carnosa", "vine"],
  ["Sweetheart hoya", "Hoya kerrii", "vine"],
  ["Swedish ivy", "Plectranthus verticillatus", "vine"],
  ["Creeping fig", "Ficus pumila", "vine"],
  ["Grape ivy", "Cissus rhombifolia", "vine"],
  ["Kangaroo vine", "Cissus antarctica", "vine"],
  ["String of hearts", "Ceropegia woodii", "succulent"],
  ["Mistletoe cactus", "Rhipsalis baccifera", "vine"],

  // Succulents
  ["String of pearls", "Curio rowleyanus", "succulent"],
  ["String of bananas", "Curio radicans", "succulent"],
  ["Burro's tail", "Sedum morganianum", "succulent"],
  ["Jade plant", "Crassula ovata", "succulent"],
  ["Aloe vera", "Aloe vera", "succulent"],
  ["Lace aloe", "Aristaloe aristata", "succulent"],
  ["Zebra haworthia", "Haworthiopsis attenuata", "succulent"],
  ["Echeveria", "Echeveria elegans", "succulent"],
  ["Hens and chicks", "Sempervivum tectorum", "succulent"],
  ["Panda plant", "Kalanchoe tomentosa", "succulent"],
  ["Mother of thousands", "Kalanchoe daigremontiana", "succulent"],
  ["Flaming Katy", "Kalanchoe blossfeldiana", "succulent"],
  ["Ghost plant", "Graptopetalum paraguayense", "succulent"],
  ["Tree aeonium", "Aeonium arboreum", "succulent"],
  ["Moonstones", "Pachyphytum oviferum", "succulent"],
  ["Gasteria", "Gasteria carinata", "succulent"],
  ["African spear", "Dracaena angolensis", "hardy"],
  ["Living stones", "Lithops pseudotruncatella", "succulent"],
  ["Pencil cactus", "Euphorbia tirucalli", "succulent"],
  ["Crown of thorns", "Euphorbia milii", "succulent"],
  ["African milk tree", "Euphorbia trigona", "succulent"],
  ["Ponytail palm", "Beaucarnea recurvata", "succulent"],
  ["Madagascar palm", "Pachypodium lamerei", "succulent"],
  ["Desert rose", "Adenium obesum", "succulent"],
  ["Century plant", "Agave americana", "succulent"],

  // Cacti
  ["Golden barrel cactus", "Kroenleinia grusonii", "cactus"],
  ["Bunny ears cactus", "Opuntia microdasys", "cactus"],
  ["Prickly pear", "Opuntia ficus-indica", "cactus"],
  ["Moon cactus", "Gymnocalycium mihanovichii", "cactus"],
  ["Old man cactus", "Cephalocereus senilis", "cactus"],
  ["Peruvian apple cactus", "Cereus repandus", "cactus"],
  ["Mexican fence post cactus", "Pachycereus marginatus", "cactus"],
  ["Saguaro", "Carnegiea gigantea", "cactus"],
  ["Fairy castle cactus", "Acanthocereus tetragonus", "cactus"],
  ["Christmas cactus", "Schlumbergera truncata", "flowering"],
  ["Easter cactus", "Hatiora gaertneri", "flowering"],

  // Palms
  ["Areca palm", "Dypsis lutescens", "palm"],
  ["Parlor palm", "Chamaedorea elegans", "palm"],
  ["Kentia palm", "Howea forsteriana", "palm"],
  ["Sago palm", "Cycas revoluta", "palm"],
  ["Majesty palm", "Ravenea rivularis", "palm"],
  ["Lady palm", "Rhapis excelsa", "palm"],
  ["Fishtail palm", "Caryota mitis", "palm"],
  ["Cat palm", "Chamaedorea cataractarum", "palm"],
  ["Pygmy date palm", "Phoenix roebelenii", "palm"],

  // Trees and shrubs
  ["Rubber plant", "Ficus elastica", "tree"],
  ["Fiddle-leaf fig", "Ficus lyrata", "tree"],
  ["Weeping fig", "Ficus benjamina", "tree"],
  ["Ginseng ficus", "Ficus microcarpa", "tree"],
  ["Dragon tree", "Dracaena marginata", "tree"],
  ["Corn plant", "Dracaena fragrans", "tree"],
  ["Song of India", "Dracaena reflexa", "tree"],
  ["Lucky bamboo", "Dracaena braunii", "hardy"],
  ["Money tree", "Pachira aquatica", "tree"],
  ["Umbrella plant", "Schefflera arboricola", "tree"],
  ["Octopus tree", "Schefflera actinophylla", "tree"],
  ["Croton", "Codiaeum variegatum", "tree"],
  ["Spineless yucca", "Yucca gigantea", "tree"],
  ["Norfolk Island pine", "Araucaria heterophylla", "tree"],
  ["Japanese aralia", "Fatsia japonica", "tree"],
  ["Lemon tree", "Citrus limon", "tree"],
  ["Calamondin orange", "Citrus microcarpa", "tree"],
  ["Olive tree", "Olea europaea", "tree"],
  ["Bay laurel", "Laurus nobilis", "tree"],

  // Flowering
  ["Phalaenopsis orchid", "Phalaenopsis amabilis", "flowering"],
  ["African violet", "Streptocarpus ionanthus", "flowering"],
  ["Rex begonia", "Begonia rex", "flowering"],
  ["Wax begonia", "Begonia cucullata", "flowering"],
  ["Cyclamen", "Cyclamen persicum", "flowering"],
  ["Geranium", "Pelargonium zonale", "flowering"],
  ["Poinsettia", "Euphorbia pulcherrima", "flowering"],
  ["Amaryllis", "Hippeastrum puniceum", "flowering"],
  ["Hibiscus", "Hibiscus rosa-sinensis", "flowering"],
  ["Gardenia", "Gardenia jasminoides", "flowering"],
  ["Jasmine", "Jasminum polyanthum", "flowering"],
  ["Camellia", "Camellia japonica", "flowering"],
  ["Azalea", "Rhododendron simsii", "flowering"],
  ["Rose", "Rosa chinensis", "flowering"],
  ["Lavender", "Lavandula angustifolia", "flowering"],
  ["Sunflower", "Helianthus annuus", "flowering"],
  ["Marigold", "Tagetes erecta", "flowering"],
  ["Petunia", "Petunia axillaris", "flowering"],
  ["Pansy", "Viola tricolor", "flowering"],
  ["Zinnia", "Zinnia elegans", "flowering"],
  ["Impatiens", "Impatiens walleriana", "flowering"],
  ["Tiger lily", "Lilium lancifolium", "flowering"],
  ["Tulip", "Tulipa gesneriana", "flowering"],
  ["Daffodil", "Narcissus pseudonarcissus", "flowering"],
  ["Hydrangea", "Hydrangea macrophylla", "flowering"],
  ["Peony", "Paeonia lactiflora", "flowering"],
  ["Hosta", "Hosta plantaginea", "flowering"],

  // Herbs
  ["Basil", "Ocimum basilicum", "herb"],
  ["Spearmint", "Mentha spicata", "herb"],
  ["Rosemary", "Salvia rosmarinus", "herb"],
  ["Thyme", "Thymus vulgaris", "herb"],
  ["Parsley", "Petroselinum crispum", "herb"],
  ["Cilantro", "Coriandrum sativum", "herb"],
  ["Chives", "Allium schoenoprasum", "herb"],
  ["Oregano", "Origanum vulgare", "herb"],
  ["Sage", "Salvia officinalis", "herb"],
  ["Dill", "Anethum graveolens", "herb"],
  ["Lemon balm", "Melissa officinalis", "herb"],
  ["Lemongrass", "Cymbopogon citratus", "herb"],
  ["Tarragon", "Artemisia dracunculus", "herb"],

  // Vegetables and fruit
  ["Tomato", "Solanum lycopersicum", "veg"],
  ["Bell pepper", "Capsicum annuum", "veg"],
  ["Strawberry", "Fragaria ananassa", "veg"],
  ["Lettuce", "Lactuca sativa", "veg"],
  ["Spinach", "Spinacia oleracea", "veg"],
  ["Cucumber", "Cucumis sativus", "veg"],
  ["Kale", "Brassica oleracea", "veg"],
  ["Radish", "Raphanus sativus", "veg"],
  ["Carrot", "Daucus carota", "veg"],

  // Carnivorous
  ["Venus flytrap", "Dionaea muscipula", "carnivorous"],
  ["Tropical pitcher plant", "Nepenthes alata", "carnivorous"],
  ["Cape sundew", "Drosera capensis", "carnivorous"],

  // More houseplants
  ["Cooper's haworthia", "Haworthia cooperi", "succulent"],
  ["Jelly bean plant", "Sedum rubrotinctum", "succulent"],
  ["String of buttons", "Crassula perforata", "succulent"],
  ["Paddle plant", "Kalanchoe luciae", "succulent"],
  ["Small-leaf spiderwort", "Tradescantia fluminensis", "vine"],
  ["Turtle vine", "Callisia repens", "vine"],
  ["Aluminum plant", "Pilea cadierei", "tropical"],
  ["Friendship plant", "Pilea involucrata", "tropical"],
  ["Polka dot begonia", "Begonia maculata", "flowering"],
  ["Flame violet", "Episcia cupreata", "flowering"],
  ["Cape primrose", "Streptocarpus rexii", "flowering"],
  ["Blushing philodendron", "Philodendron erubescens", "tropical"],
  ["Satin pothos", "Scindapsus pictus", "vine"],
  ["Mini monstera", "Rhaphidophora tetrasperma", "vine"],
  ["Boxwood", "Buxus sempervirens", "tree"],
  ["Clivia", "Clivia miniata", "flowering"],
  ["Dendrobium orchid", "Dendrobium nobile", "flowering"],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, {
      headers: { "User-Agent": "floracle-seed-script/1.0 (student project)" },
    });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await sleep(3000 * (i + 1));
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Gave up after ${tries} tries: ${url}`);
}

const isOk = (photo) => photo && ALLOWED_LICENSES.has((photo.license_code || "").toLowerCase());

// "https://.../square.jpg" (75px) -> ".../small.jpg" (240px)
export const toSmall = (url) => (url ? url.replace("/square.", "/small.") : url);

export function pickTaxon(results, species) {
  const want = species.toLowerCase();
  return (
    results.find((t) => (t.name || "").toLowerCase() === want) ||
    results.find((t) => (t.matched_term || "").toLowerCase() === want) ||
    results[0] ||
    null
  );
}

// Returns { photo_url, photo_credit } or null when no commercial-safe photo exists.
export async function findPhoto(species, common, fetchJson = getJson) {
  const queries = [species, common];
  for (const q of queries) {
    const found = await fetchJson(
      `${API}/taxa?q=${encodeURIComponent(q)}&rank=species&is_active=true&per_page=5`,
    );
    const taxon = pickTaxon(found.results || [], species);
    if (!taxon) continue;

    if (isOk(taxon.default_photo)) {
      return {
        photo_url: toSmall(taxon.default_photo.url) || taxon.default_photo.medium_url,
        photo_credit: taxon.default_photo.attribution,
      };
    }
    // default photo is not commercial-safe: look through the taxon's other photos
    await sleep(DELAY_MS);
    const detail = await fetchJson(`${API}/taxa/${taxon.id}`);
    const alt = ((detail.results || [])[0]?.taxon_photos || [])
      .map((tp) => tp.photo)
      .find(isOk);
    if (alt) {
      return {
        photo_url: toSmall(alt.url) || alt.medium_url,
        photo_credit: alt.attribution,
      };
    }
  }
  return null;
}

export function buildRecord(id, [common, species, category], photo) {
  return {
    id,
    common_name: common,
    species,
    category,
    photo_url: photo?.photo_url ?? null,
    photo_credit: photo?.photo_credit ?? null,
    ...PRESETS[category],
  };
}

async function main() {
  const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
  const out = [];
  const misses = [];

  for (let i = 0; i < PLANTS.length; i++) {
    const row = PLANTS[i];
    const [common, species] = row;
    let photo = cache[species];
    if (photo === undefined) {
      try {
        photo = await findPhoto(species, common);
      } catch (e) {
        console.log(`  ! ${species}: ${e.message}`);
        photo = undefined; // not cached, will retry next run
      }
      if (photo !== undefined) {
        cache[species] = photo;
        mkdirSync(dirname(CACHE), { recursive: true });
        writeFileSync(CACHE, JSON.stringify(cache, null, 2));
      }
      await sleep(DELAY_MS);
    }
    if (!photo) misses.push(`${common} (${species})`);
    out.push(buildRecord(i + 1, row, photo));
    console.log(`[${i + 1}/${PLANTS.length}] ${common}: ${photo ? "photo ok" : "NO PHOTO"}`);
  }

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 2));
  console.log(`\nWrote ${out.length} plants to ${OUT}`);
  if (misses.length) {
    console.log(`\n${misses.length} without a commercial-safe photo (the app shows a placeholder):`);
    misses.forEach((m) => console.log("  - " + m));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
