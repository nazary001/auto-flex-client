/*
 * Google product category (GPC) for a catalog product, as a numeric id of the Google product taxonomy
 * (https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt, version 2021-09-21).
 * Used by the Merchant Center feed (g:google_product_category) and the Product JSON-LD (CategoryCode).
 *
 * The taxonomy has no leaf for most car accessories (floor mats, deflectors, side steps…), so the
 * closest parent is used. A leaf-category override wins over its top-level group; anything unmapped
 * falls back to «Vehicles & Parts > Vehicle Parts & Accessories».
 */

/** Vehicles & Parts > Vehicle Parts & Accessories */
export const GPC_VEHICLE_PARTS = 5613;

export const GPC_TAXONOMY_URL = "https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt";

/** Top-level catalog group (slug) → GPC id */
const BY_GROUP: Record<string, number> = {
  avtokhimiia: 913, // Vehicle Maintenance, Care & Decor
  shumovibroizoliatsiia: GPC_VEHICLE_PARTS,
  "khrom-nakladky": 8227, // Motor Vehicle Frame & Body Parts
  "kenhuriatnyky-ta-pidnizhky": 8227,
  "bahazhnyky-ta-duhy-na-dakh": 6041, // Vehicle Base Rack Systems
  obvisy: 8227,
  kylymky: 8232, // Motor Vehicle Carpet & Upholstery
  bryzkovyky: 8227,
  kovpaky: 2556, // Motor Vehicle Wheel Parts
  chokhly: 8232,
  shyldyky: 5995, // Vehicle Emblems & Hood Ornaments
  "universalni-avtoaksesuary": GPC_VEHICLE_PARTS,
  deflektory: 8227,
  "aksesuary-v-salon": 8233, // Motor Vehicle Interior Fittings
  avtosvitlo: 3318, // Motor Vehicle Lighting
  "zakhyst-dnyshcha": 8227,
  "lystovyi-plastyk-dlia-tiuninhu": GPC_VEHICLE_PARTS,
  elektronika: 899, // Motor Vehicle Parts
  "kuzovni-zapchastyny": 8227,
  "avtomobilni-dysky": 6090, // Automotive Rims & Wheels
  avtolampy: 3318,
  "offroad-aksesuary": GPC_VEHICLE_PARTS,
  "inshi-tovary": GPC_VEHICLE_PARTS,
};

/** Leaf category (slug) → GPC id, where the leaf has a closer match than its group */
const BY_LEAF: Record<string, number> = {
  // Автохімія
  avtokosmetyka: 2895, // Vehicle Cleaning
  "servetky-ta-hanchirky": 2895,
  avtoshampuni: 2590, // Car Wash Solutions
  "ochysnyky-skla": 2846, // Vehicle Glass Cleaners
  "polirol-dlia-skla-ta-far": 2846,
  "poliroli-dlia-kuzova": 2643, // Vehicle Waxes, Polishes & Protectants
  antyfryzy: 2635, // Vehicle Antifreeze
  "ridyny-dlia-omyvacha-skla": 2788, // Vehicle Fluids
  aromatyzatory: 2789, // Vehicle Air Fresheners
  "aromatyzatory-v-avto": 2789,
  // Хром-накладки
  "khrom-nakladky-v-salon": 8233,
  "nakladky-na-dzerkala": 2642, // Motor Vehicle Mirrors
  // Кенгурятники та підніжки
  farkopy: 8228, // Motor Vehicle Towing
  // Багажники та дуги на дах
  avtoboksy: 4240, // Vehicle Cargo Racks
  "koshyky-na-dakh": 4240,
  "kriplennia-dlia-lyzh": 6043, // Vehicle Ski & Snowboard Racks
  "kriplennia-dlia-velosypeda": 2836, // Vehicle Bicycle Racks
  "komplektuiuchi-dlia-reilinhiv": 6454, // Motor Vehicle Carrying Rack Accessories
  "kriplennia-drabyny-na-dakh": 6454,
  // Обвіси
  "nasadky-na-hlushnyk": 908, // Motor Vehicle Exhaust
  dzerkala: 2642,
  kunhy: 2494, // Vehicle Hardtops
  "navisni-bahazhnyky": 3472, // Motor Vehicle Carrying Racks
  // Чохли
  "chokhly-na-kermo": 8464, // Vehicle Steering Wheel Covers
  "chokhly-tenty-na-avtomobil": 8310, // Automotive Storage Covers
  "chokhly-na-kapot": 3436, // Vehicle Covers
  "chokhly-na-remeni-bezpeky": 326120, // Vehicle Seat Belt Covers
  // Шильдики
  "kovpachky-na-dysky": 2556,
  // Універсальні автоаксесуари
  "ramky-nomernoho-znaka": 5994, // Vehicle License Plate Frames
  // Дефлектори
  "deflektory-vikon": 2534, // Motor Vehicle Window Parts & Accessories
  "deflektor-lobovoho-skla": 2534,
  kozyrky: 2534,
  // Аксесуари в салон
  kerma: 8235, // Motor Vehicle Controls
  "nakladky-na-pedali": 8235,
  "ruchky-kpp": 8142, // Vehicle Shift Knobs
  "chokhly-na-kpp": 8463, // Vehicle Shift Boots
  sydinnia: 8238, // Motor Vehicle Seating
  "nakladky-na-panel": 2582, // Vehicle Dashboard Accessories
  "polytsi-na-panel": 2582,
  "sumky-orhanaizery-v-bahazhnyk": 2290, // Vehicle Organizers
  "orhanaizery-na-spynku-sydinnia": 2290,
  // Електроніка
  "dodatkovi-obihrivachi": 2805, // Motor Vehicle Climate Control
  kamery: 6968, // Motor Vehicle Parking Cameras
  // Кузовні запчастини
  "dzerkala-v-zbori": 2642,
  "shchitky-skloochysnyka": 2534,
  sklo: 2534,
  "halmivni-systemy": 2977, // Motor Vehicle Braking
};

/**
 * @param groupId top-level category id (slug), `Product.groupId`
 * @param categoryId leaf category id (slug), `Product.categoryId`
 */
export function googleProductCategory(groupId?: string | null, categoryId?: string | null): number {
  return (categoryId && BY_LEAF[categoryId]) || (groupId && BY_GROUP[groupId]) || GPC_VEHICLE_PARTS;
}
