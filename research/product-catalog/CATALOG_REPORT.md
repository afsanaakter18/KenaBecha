# KenaBecha — Verified 316-Product Bangladesh FMCG Catalog Report

## 1. Executive Summary

- **Total Verified Records:** **316** distinct Bangladesh retail FMCG products
- **Verification Date:** `2026-12-09`
- **Primary Sources:** Live product pages from **Shwapno** (`299` records) and **Khaas Food** (`17` records)
- **Distinct Brands:** **103** Bangladeshi and international retail brands
- **Categories Covered:** All **10** target FMCG categories
- **Output Artifacts:**
  - `research/product-catalog/product_catalog.json`
  - `research/product-catalog/product_catalog.csv`
  - `research/product-catalog/CATALOG_REPORT.md`

---

## 2. Field Verification & Data Completeness Summary

| Field | Populated / Verified | Unverified (`null`) | Initial / Static | Notes |
| --- | --- | --- | --- | --- |
| `name` | 316 (100%) | 0 | — | Exact product names extracted from live product pages |
| `brand` | 316 (100%) | 0 | — | Verified from retailer manufacturer metadata and brand prefix mapping |
| `category` | 316 (100%) | 0 | — | Normalized into the 10 required KenaBecha FMCG categories |
| `pack_size` | 316 (100%) | 0 | — | Extracted from verified product titles / variant metadata |
| `unit` | 316 (100%) | 0 | — | Normalized retail packaging unit (`pack`, `bottle`, `jar`, `bar`, `tube`, `box`, `can`, `tin`, `sachet`) |
| `sku` | 316 (100%) | 0 | — | Unique internal KenaBecha SKUs (`KB-<CAT>-001` .. `KB-<CAT>-NNN`) |
| `barcode` | **0 (0%)** | **316 (100%)** | — | Left `null`; neither Shwapno nor Khaas Food exposes EAN/GTIN barcodes in public product payloads, and Open Food Facts API returned HTTP 503 (account-gated). No barcodes were guessed or fabricated. |
| `selling_price` | **316 (100%)** | **0 (0%)** | — | Live BDT (`৳`) retail selling prices extracted on `2026-12-09` (Range: `৳2` – `৳2,400`, Median: `৳125`) |
| `cost_price` | 0 (0%) | **316 (100%)** | — | Left `null`; wholesale/cost prices are not publicly disclosed and were not guessed |
| `stock_quantity` | — | — | 316 (`0`) | Initialized to `0` for new catalog setup |
| `min_stock_level` | — | — | 316 (`0`) | Initialized to `0` for new catalog setup |
| `source_url` | 316 (100%) | 0 | — | Unique, verified live product page URL for every record |
| `source_name` | 316 (100%) | 0 | — | `Shwapno` (`299`) and `Khaas Food` (`17`) |
| `verification_date` | 316 (100%) | 0 | — | `2026-12-09` |
| `data_status` | 316 (100%) | 0 | — | All 316 records marked `partially_verified` (identity, brand, pack size, selling price, and URL verified; `barcode` and `cost_price` are `null`) |

---

## 3. Category Distribution

| # | Category | SKU Prefix | Record Count | Example Brands |
| --- | --- | --- | ---: | --- |
| 1 | Rice, flour, lentils and staples | `KB-STA` | 34 | ACI Pure, ACI Nutrilife, Aarong, Fresh, Khaas Food, Pran, Pusti, Rupchanda, Teer |
| 2 | Spices, salt and sugar | `KB-SPC` | 32 | ACI Pure, Ahmed, BD Food, Fresh, Khaas Food, Maggi, Pran, Radhuni, Teer |
| 3 | Edible oil and ghee | `KB-OIL` | 28 | Aarong Dairy, ACI Pure, Danish, Farm Fresh, Fresh, Khaas Food, Milk Vita, Pran, Pusti, Rupchanda, Teer |
| 4 | Dairy and eggs | `KB-DRY` | 32 | Aarong Dairy, Arla Dano, Danish, Diploma, Farm Fresh, Fresh, Kazi Farms, Khaas Food, Marks, Milk Vita, Paragon, Pran, Pusti, Starship |
| 5 | Beverages and bottled water | `KB-BEV` | 34 | 7Up, Aquafina, Clemon, Coca-Cola, Fanta, Finlays, Fresh, Hamdard (Rooh Afza), Horlicks, Khaas Food, Kinley, Mirinda, Mojo, Mum, Nescafe, Pepsi, Pran, Spa, Sprite, Tang |
| 6 | Biscuits, bakery and snacks | `KB-SNK` | 34 | ACI Fun, ACI Pure, Ahmed, BD Food, Bombay Sweets, Cadbury, Dan Cake, Danish, Dekko, Fiza, Fresh, Haque, Kishwan, Lay's, Olympic, Pran, Pran All Time, Pringles |
| 7 | Noodles and packaged foods | `KB-NDL` | 32 | ACI Pure, Ahmed, BD Food, Dekko, Doodles, Heinz, Kellogg's, Khaas Food, Maggi, MAMA, Pran, Quaker, Radhuni, Sajeeb |
| 8 | Personal care | `KB-PER` | 34 | Closeup, Colgate, Dettol, Dove, Gillette, Keya, Lifebuoy, Lux, Mediplus, Meril, Nivea, Pantene, Parachute, Pond's, Savlon, Senora, Sensodyne, Sunsilk, Whisper |
| 9 | Baby care | `KB-BAB` | 24 | Biomil, Himalaya, Huggies, Johnson's Baby, Kodomo, Meril, Nestle Cerelac, Nestle Lactogen, Pampers, Pepsodent, Savlon, Savlon Twinkle |
| 10 | Household cleaning and hygiene | `KB-HSH` | 32 | ACI, Bashundhara, Chaka, Clean Jet, Cocorex, Dettol, Fay, Fresh, Good Knight, Harpic, Keya, Magiclean, Odonil, Rin, Savlon, Surf Excel, Trix, Tylox, Unilever (X-Vim), Vim, Wheel |
| | **Total** | | **316** | **103 distinct brands** |

---

## 4. Packaging Unit Breakdown

| Unit | Count |
| --- | ---: |
| `pack` | 177 |
| `bottle` | 64 |
| `bar` | 16 |
| `jar` | 16 |
| `tube` | 12 |
| `box` | 11 |
| `can` | 8 |
| `tin` | 7 |
| `sachet` | 5 |
| **Total** | **316** |

---

## 5. Methodology & Quality Checks

### Source Selection & Extraction
- **Shwapno (`https://www.shwapno.com`):** Indexed official product sitemaps (`sitemap-products-1.xml` through `sitemap-products-30.xml`, 14,951 URLs), filtered out promotional bundles (`Buy X Get Y`, combos, gifts), loose fresh produce/meat/fish, and non-FMCG hardware/apparel, then fetched live Next.js RSC product payloads to extract exact product titles, BDT `priceValue`, manufacturer metadata, and category breadcrumbs.
- **Khaas Food (`https://www.khaasfood.com`):** Indexed `sitemap.xml` (`/product/...` URLs) and extracted live product names, `variationName` pack sizes, and BDT `salePrice` / `regularPrice` from product pages.
- **Chaldal & Open Food Facts:** Tested during source discovery; Chaldal's sitemap endpoint returned HTTP 503 bot-protection HTML and Open Food Facts API returned HTTP 503 requiring an authenticated account. Therefore, only directly verified live Shwapno and Khaas Food pages were used.

### Deduplication & Quality Verification Results
Automated validation against `product_catalog.json` and `product_catalog.csv` confirmed:
- **Record Count:** `316` rows in JSON and `316` data rows in CSV (headers match all 15 required schema fields).
- **Unique SKUs:** `316 / 316` unique (`KB-STA-001` through `KB-HSH-032`).
- **Unique Source URLs:** `316 / 316` unique valid `https://www.shwapno.com/...` or `https://www.khaasfood.com/...` URLs.
- **Unique Product + Pack-Size Combinations:** `316 / 316` unique; multi-pack variants (e.g., `1 kg` vs `2 kg`, `500 ml` vs `1 L`) are included only where genuinely listed as distinct product SKUs on the source retailer.
- **Zero Fabricated Fields:** `barcode` (`316` `null`) and `cost_price` (`316` `null`) were never guessed; `stock_quantity` and `min_stock_level` are all `0`.

### Isolation Confirmation
- No React components, backend routes, MySQL schemas, database records, existing mock data (`src/pages/products/mockProducts.js`), or `.env` files were modified or imported into.
