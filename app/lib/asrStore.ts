export interface AsrCoordinates {
  lat: number;
  lng: number;
  zone?: string;
}

export interface AsrPhotos {
  outside?: string;
  inside?: string;
}

export interface K1FormRecord {
  mode: "pdf" | "photos";
  pdfName?: string;
  pdfDataUrl?: string;
  pages?: [string | null, string | null, string | null];
  filedAt: string;
}

export interface LicenceEntry {
  id: string;
  type: string;
  number: string;
  expiryDate?: string;
  docName?: string;
  docDataUrl?: string;
}

export interface BusinessDetailsRecord {
  legalName: string;
  businessType: string;
  authorisedRep: string;
  productCategories: string;
  businessEmail: string;
  registeredAddress: string;
  interviewedName: string;
  interviewedRole: string;
  interviewedEmail: string;
  interviewedAddress: string;
  interviewedPhoto?: string;
  interviewedVideoRecorded?: boolean;
  licences: LicenceEntry[];
  verifiedAt: string;
}

export interface SellingSetupRecord {
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  settlementCycle: string;
  pickupFromShop: boolean;
  pickupAddress: string;
  pickupContact: string;
  pickupTimings: string;
  pickupDays: string;
  orderCutoff: string;
  packagingMode: string;
  returnAddress: string;
  termsAccepted: boolean;
  submittedBy: string;
  submittedAt: string;
}

export interface AsrRecord {
  id: string;
  shopName: string;
  locality: string;
  address: string;
  mainProducts: string;
  primaryMobile: string;
  secondaryMobile?: string;
  email: string;
  interviewedName: string;
  role: string;
  createdAt: string;
  status: "Active" | "Pending" | "Under review";
  coordinates?: AsrCoordinates;
  photos?: AsrPhotos;
  k1Form?: K1FormRecord;
  businessDetails?: BusinessDetailsRecord;
  sellingSetup?: SellingSetupRecord;
}

export const SAMPLE_ASR_RECORDS: AsrRecord[] = [
  {
    id: "48K29M73",
    shopName: "Salbari Bazaar Store",
    locality: "Salbari Bazaar, Assam",
    address: "Main Road, Salbari Bazaar, Baksa, Assam 781318",
    mainProducts: "Audio gear, smartwatches, cables, mobile accessories",
    primaryMobile: "+91 98765 43210",
    secondaryMobile: "+91 98111 22440",
    email: "contact@salbaribazaar.in",
    interviewedName: "Rajesh Sharma",
    role: "Owner",
    createdAt: "17 Dec 2026",
    status: "Active",
    coordinates: { lat: 26.6013, lng: 91.5161, zone: "Salbari Bazaar · Baksa, Assam" },
  },
  {
    id: "73P92A14",
    shopName: "Rupahihat Traders",
    locality: "Rupahi, Assam",
    address: "NH-37, Rupahihat, Nagaon, Assam 782125",
    mainProducts: "Ethnic wear, handloom sarees, bridal fabrics",
    primaryMobile: "+91 99102 88311",
    secondaryMobile: "",
    email: "hello@rupahihat.co",
    interviewedName: "Meera Kapoor",
    role: "Managing Partner",
    createdAt: "16 Dec 2026",
    status: "Active",
    coordinates: { lat: 26.4374, lng: 92.7177, zone: "Rupahi · Nagaon, Assam" },
  },
  {
    id: "61N84R52",
    shopName: "Urban Sole Studio",
    locality: "Linking Road, Bandra",
    address: "Ground Floor, 18 Linking Road, Bandra West, Mumbai 400050",
    mainProducts: "Sneakers, leather loafers, shoe care kits",
    primaryMobile: "+91 98204 55190",
    secondaryMobile: "+91 98204 55191",
    email: "store@urbansole.in",
    interviewedName: "Arjun Mehta",
    role: "Store Manager",
    createdAt: "15 Dec 2026",
    status: "Active",
    coordinates: { lat: 19.0607, lng: 72.8362, zone: "Mumbai West · Bandra" },
  },
  {
    id: "29T54L88",
    shopName: "Brahmaputra Craft House",
    locality: "Fancy Bazaar, Guwahati",
    address: "2nd Floor, MG Road, Fancy Bazaar, Guwahati, Assam 781001",
    mainProducts: "Handloom sarees, ethnic wear",
    primaryMobile: "+91 94350 77218",
    secondaryMobile: "+91 94350 77219",
    email: "onboarding@brahmaputracraft.in",
    interviewedName: "Ananya Das",
    role: "Proprietor",
    createdAt: "19 Dec 2026",
    status: "Pending",
    coordinates: { lat: 26.1856, lng: 91.7412, zone: "Fancy Bazaar · Guwahati" },
    k1Form: {
      mode: "pdf",
      pdfName: "K1_Brahmaputra_Craft.pdf",
      filedAt: "19 Dec 2026 · 11:20 AM",
    },
    businessDetails: {
      legalName: "Brahmaputra Craft House Proprietorship",
      businessType: "Sole Proprietorship",
      authorisedRep: "Ananya Das",
      productCategories: "Handloom sarees, Ethnic wear",
      businessEmail: "compliance@brahmaputracraft.in",
      registeredAddress: "MG Road, Fancy Bazaar, Guwahati 781001",
      interviewedName: "Ananya Das",
      interviewedRole: "Proprietor",
      interviewedEmail: "ananya@brahmaputracraft.in",
      interviewedAddress: "Uzan Bazaar, Guwahati 781001",
      licences: [
        {
          id: "lic-1",
          type: "GSTIN",
          number: "18AAAPB4821K1Z5",
          expiryDate: "Perpetual",
          docName: "gst_certificate.pdf",
        },
        {
          id: "lic-2",
          type: "Trade Licence",
          number: "GMC/TL/2026/09412",
          expiryDate: "31 Mar 2027",
          docName: "gmc_trade_licence.pdf",
        },
      ],
      verifiedAt: "19 Dec 2026 · 11:45 AM",
    },
  },
  {
    id: "85M19K42",
    shopName: "Northeast Audio & Tech",
    locality: "GS Road, Dispur",
    address: "Shop 14, Hub Mall, GS Road, Dispur, Guwahati 781005",
    mainProducts: "Audio gear, smartwatches, cables, mobile accessories",
    primaryMobile: "+91 97061 33904",
    secondaryMobile: "",
    email: "ops@neaudio.in",
    interviewedName: "Vikram Kalita",
    role: "Co-Founder",
    createdAt: "18 Dec 2026",
    status: "Under review",
    coordinates: { lat: 26.1433, lng: 91.7898, zone: "GS Road · Dispur, Guwahati" },
    k1Form: {
      mode: "photos",
      filedAt: "18 Dec 2026 · 04:15 PM",
    },
    businessDetails: {
      legalName: "Northeast Audio & Tech LLP",
      businessType: "LLP",
      authorisedRep: "Vikram Kalita",
      productCategories: "Audio gear, Smartwatches, Cables, Mobile accessories",
      businessEmail: "finance@neaudio.in",
      registeredAddress: "Shop 14, Hub Mall, GS Road, Dispur 781005",
      interviewedName: "Vikram Kalita",
      interviewedRole: "Co-Founder",
      interviewedEmail: "vikram@neaudio.in",
      interviewedAddress: "Zoo Road, Guwahati 781024",
      licences: [
        {
          id: "lic-3",
          type: "GSTIN",
          number: "18AABFN9104M1Z2",
          expiryDate: "Perpetual",
          docName: "llp_gstin.pdf",
        },
      ],
      verifiedAt: "18 Dec 2026 · 05:05 PM",
    },
    sellingSetup: {
      accountHolder: "Northeast Audio & Tech LLP",
      accountNumber: "XXXX XXXX 4821",
      ifsc: "HDFC0001842",
      settlementCycle: "T+2 Business Days",
      pickupFromShop: true,
      pickupAddress: "Shop 14, Hub Mall, GS Road, Dispur 781005",
      pickupContact: "+91 97061 33904",
      pickupTimings: "10:30 AM – 06:30 PM",
      pickupDays: "Mon – Sat",
      orderCutoff: "04:00 PM",
      packagingMode: "Ample Standard Box",
      returnAddress: "Shop 14, Hub Mall, GS Road, Dispur 781005",
      termsAccepted: true,
      submittedBy: "Vikram Kalita",
      submittedAt: "18 Dec 2026 · 05:40 PM",
    },
  },
];

const STORAGE_KEY = "ample-asr-records";

export function normalizeAsrId(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export function getAllAsrRecords(): AsrRecord[] {
  if (typeof window === "undefined") return SAMPLE_ASR_RECORDS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_ASR_RECORDS;
    const saved = JSON.parse(raw) as AsrRecord[];
    const merged = [...saved];
    for (const sample of SAMPLE_ASR_RECORDS) {
      if (!merged.some((r) => normalizeAsrId(r.id) === sample.id)) {
        merged.push(sample);
      }
    }
    return merged;
  } catch {
    return SAMPLE_ASR_RECORDS;
  }
}

export interface CatalogProduct {
  id: string;
  name: string;
  variant: string;
  price: number;
  inStock: boolean;
}

const CATEGORY_CATALOG_MAP: Record<string, Omit<CatalogProduct, "id">[]> = {
  "audio gear": [
    { name: "Studio Wireless Headphones", variant: "Matte Black · ANC", price: 4999, inStock: true },
    { name: "Compact Bluetooth Speaker", variant: "Slate Grey · 12h Battery", price: 2499, inStock: true },
    { name: "USB-C Condenser Mic", variant: "Charcoal · Desk Stand", price: 3299, inStock: true },
    { name: "True Wireless Earbuds Pro", variant: "Pearl White · Case", price: 1899, inStock: false },
  ],
  smartwatches: [
    { name: "Pulse AMOLED Watch 44mm", variant: "Graphite · Silicone Strap", price: 5499, inStock: true },
    { name: "Active Fitness Band", variant: "Midnight · Water Resistant", price: 2199, inStock: true },
    { name: "Classic Steel Chrono", variant: "Silver · Leather Band", price: 7999, inStock: true },
  ],
  cables: [
    { name: "Braided USB-C Fast Cable 2m", variant: "100W PD · Space Grey", price: 599, inStock: true },
    { name: "Lightning to USB-C 1.5m", variant: "MFi Certified · White", price: 899, inStock: true },
    { name: "4-in-1 Multi Hub Adapter", variant: "Aluminum · HDMI + USB 3.0", price: 1699, inStock: true },
  ],
  "mobile accessories": [
    { name: "MagSafe Matte Case", variant: "Obsidian · Shockproof", price: 799, inStock: true },
    { name: "20W GaN Fast Charger", variant: "Compact · Dual Port", price: 1299, inStock: true },
    { name: "Tempered Glass Guard 2-Pack", variant: "Edge-to-Edge · Clear", price: 449, inStock: true },
  ],
  "ethnic wear": [
    { name: "Chanderi Embroidered Kurta Set", variant: "Ivory · Pure Silk Blend", price: 3890, inStock: true },
    { name: "Banarasi Brocade Dupatta", variant: "Crimson Gold · Handwoven", price: 2650, inStock: true },
    { name: "Festive Nehru Jacket", variant: "Raw Silk · Charcoal", price: 3190, inStock: true },
  ],
  "handloom sarees": [
    { name: "Kanjivaram Pure Silk Saree", variant: "Emerald & Zari Border", price: 12490, inStock: true },
    { name: "Tussar Handloom Saree", variant: "Natural Beige · Temple Print", price: 6850, inStock: true },
    { name: "Linen Zari Weave Saree", variant: "Soft Ash · 6.2m with Blouse", price: 4490, inStock: false },
  ],
  sneakers: [
    { name: "Court Low Leather Sneaker", variant: "Triple White · EU 42", price: 4299, inStock: true },
    { name: "Retro Runner Mesh", variant: "Grey / Gum Sole · EU 41", price: 3799, inStock: true },
    { name: "High-Top Canvas Classic", variant: "Jet Black · EU 43", price: 2899, inStock: true },
  ],
};

export function getProductsForCategory(category: string): CatalogProduct[] {
  const key = category.trim().toLowerCase();
  const matched = CATEGORY_CATALOG_MAP[key];
  if (matched) {
    return matched.map((item, idx) => ({
      id: `${key}-${idx + 1}`,
      ...item,
    }));
  }

  // Fallback generated products for any custom category entered in Create ASR
  const label = category.trim();
  const capitalized = label.charAt(0).toUpperCase() + label.slice(1);
  return [
    {
      id: `${key}-1`,
      name: `${capitalized} — Essential Edition`,
      variant: "Standard · Ready to Ship",
      price: 1299,
      inStock: true,
    },
    {
      id: `${key}-2`,
      name: `${capitalized} — Pro Series`,
      variant: "Premium Finish · Warranty",
      price: 2499,
      inStock: true,
    },
    {
      id: `${key}-3`,
      name: `${capitalized} — Value Pack`,
      variant: "Bundle Set · Best Seller",
      price: 3499,
      inStock: true,
    },
  ];
}

export function saveAsrRecord(record: AsrRecord): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as AsrRecord[]) : [];
    const filtered = existing.filter(
      (r) => normalizeAsrId(r.id) !== normalizeAsrId(record.id)
    );
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([record, ...filtered])
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function updateAsrMapping(
  id: string,
  mapping: { coordinates: AsrCoordinates; photos: AsrPhotos }
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    coordinates: mapping.coordinates,
    photos: mapping.photos,
  };
  saveAsrRecord(updated);
  return updated;
}

export function saveK1Form(
  id: string,
  k1Form: K1FormRecord
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    k1Form,
  };
  saveAsrRecord(updated);
  return updated;
}

export function saveBusinessDetails(
  id: string,
  businessDetails: BusinessDetailsRecord
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    businessDetails,
  };
  saveAsrRecord(updated);
  return updated;
}

export function submitSellingSetup(
  id: string,
  sellingSetup: SellingSetupRecord
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    status: "Under review",
    sellingSetup,
  };
  saveAsrRecord(updated);
  return updated;
}

export function saveSellingDraft(
  id: string,
  sellingSetup: SellingSetupRecord
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    sellingSetup,
  };
  saveAsrRecord(updated);
  return updated;
}

export function updateAsrStatus(
  id: string,
  status: AsrRecord["status"]
): AsrRecord | null {
  const all = getAllAsrRecords();
  const target = all.find((r) => normalizeAsrId(r.id) === normalizeAsrId(id));
  if (!target) return null;
  const updated: AsrRecord = {
    ...target,
    status,
  };
  saveAsrRecord(updated);
  return updated;
}

export function getMerchantCategories(record: AsrRecord): string[] {
  return record.mainProducts
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
}
