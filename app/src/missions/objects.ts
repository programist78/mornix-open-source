import { t } from "@/const/translations";
import { Alarm } from "@/src/alarm/alarm.types";
import { MissionSettings } from "./mission.types";
import { seededRandomPick } from "./random";

const GOOD_OBJECT_IDS = [
  "shoes",
  "coffee-mug",
  "water-bottle",
  "toilet",
  "book",
  "plant",
  "plate",
  "backpack",
  "headphones",
] as const;

const MEDIUM_OBJECT_IDS = [
  "toothbrush",
  "fridge",
  "keys",
  "lamp",
  "tv-remote",
  "stove",
  "lotion-bottle",
  "towel",
] as const;

export const SUPPORTED_OBJECT_IDS = [
  ...GOOD_OBJECT_IDS,
  ...MEDIUM_OBJECT_IDS,
] as const;

export type SupportedObjectId = (typeof SUPPORTED_OBJECT_IDS)[number];

const MIN_OBJECT_CONFIDENCE_THRESHOLD = 0.15;

export const OBJECT_CONFIDENCE_THRESHOLDS: Record<SupportedObjectId, number> = {
  shoes: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  "coffee-mug": MIN_OBJECT_CONFIDENCE_THRESHOLD,
  "water-bottle": MIN_OBJECT_CONFIDENCE_THRESHOLD,
  toilet: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  book: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  plant: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  plate: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  backpack: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  headphones: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  toothbrush: 0.06,
  fridge: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  keys: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  lamp: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  "tv-remote": MIN_OBJECT_CONFIDENCE_THRESHOLD,
  stove: MIN_OBJECT_CONFIDENCE_THRESHOLD,
  "lotion-bottle": MIN_OBJECT_CONFIDENCE_THRESHOLD,
  towel: MIN_OBJECT_CONFIDENCE_THRESHOLD,
};

export const OBJECT_SYNONYMS: Record<SupportedObjectId, string[]> = {
  shoes: [
    "shoe",
    "shoes",
    "sneaker",
    "sneakers",
    "trainer",
    "trainers",
    "running shoe",
    "athletic shoe",
    "footwear",
    "boot",
    "boots",
    "slipper",
    "slippers",
    "sandal",
    "sandals",
  ],
  "coffee-mug": [
    "mug",
    "coffee mug",
    "cup",
    "coffee cup",
    "tea cup",
    "teacup",
    "ceramic mug",
    "drinkware",
    "beverage",
    "beverage holder",
    "tableware",
    "container",
  ],
  "water-bottle": [
    "bottle",
    "water bottle",
    "drinking bottle",
    "sports bottle",
    "plastic bottle",
    "flask",
    "canteen",
    "thermos",
    "drink bottle",
    "beverage bottle",
    "container",
  ],
  toilet: [
    "toilet",
    "commode",
    "lavatory",
    "toilet bowl",
    "bathroom fixture",
    "plumbing fixture",
    "wc",
    "water closet",
  ],
  book: [
    "book",
    "books",
    "notebook",
    "notepad",
    "binder",
    "paperback",
    "hardcover",
    "textbook",
    "workbook",
    "journal",
    "diary",
    "magazine",
    "publication",
    "novel",
    "booklet",
    "manual",
    "document",
    "paper",
    "pages",
    "reading material",
    "printed matter",
  ],
  plant: [
    "plant",
    "plants",
    "houseplant",
    "potted plant",
    "flowerpot",
    "flower pot",
    "flower",
    "flowers",
    "foliage",
    "leaf",
    "leaves",
    "succulent",
    "cactus",
    "vase plant",
    "greenery",
  ],
  plate: [
    "plate",
    "dish",
    "dinner plate",
    "saucer",
    "platter",
    "bowl",
    "tableware",
    "serveware",
    "ceramic",
    "food plate",
  ],
  backpack: [
    "backpack",
    "bag",
    "school bag",
    "knapsack",
    "rucksack",
    "daypack",
    "pack",
    "luggage",
    "satchel",
    "handbag",
    "tote",
  ],
  headphones: [
    "headphones",
    "headphone",
    "earphones",
    "earphone",
    "earbuds",
    "ear buds",
    "headset",
    "audio headset",
    "wireless headphones",
    "audio equipment",
  ],
  toothbrush: [
    "toothbrush",
    "tooth brush",
    "toothbrushes",
    "electric toothbrush",
    "manual toothbrush",
    "toothpaste",
    "toothpaste tube",
    "brush",
    "dental brush",
    "oral care",
    "oral hygiene",
    "dental care",
    "dental hygiene",
    "dentifrice",
    "bathroom accessory",
    "bathroom counter",
    "bathroom sink",
    "sink",
    "washbasin",
    "wash basin",
    "hygiene product",
    "personal care",
    "toiletry",
    "toiletries",
    "bristles",
  ],
  fridge: [
    "fridge",
    "refrigerator",
    "freezer",
    "icebox",
    "kitchen appliance",
    "appliance",
    "cooler",
    "cold storage",
  ],
  keys: [
    "key",
    "keys",
    "keychain",
    "key chain",
    "key ring",
    "keyring",
    "car key",
    "house key",
    "metal key",
    "lock key",
  ],
  lamp: [
    "lamp",
    "lampshade",
    "lamp shade",
    "light",
    "light fixture",
    "table lamp",
    "desk lamp",
    "floor lamp",
    "lighting",
    "bulb",
    "light bulb",
  ],
  "tv-remote": [
    "remote",
    "remote control",
    "tv remote",
    "television remote",
    "controller",
    "control",
    "device remote",
    "electronics",
    "electronic device",
  ],
  stove: [
    "stove",
    "oven",
    "cooktop",
    "range",
    "hob",
    "burner",
    "gas stove",
    "electric stove",
    "kitchen stove",
    "cooking appliance",
    "kitchen appliance",
    "appliance",
  ],
  "lotion-bottle": [
    "bottle",
    "lotion",
    "lotion bottle",
    "cosmetic",
    "cosmetics",
    "cream",
    "cream bottle",
    "pump bottle",
    "soap bottle",
    "shampoo bottle",
    "toiletry",
    "toiletries",
    "personal care",
    "skincare",
    "container",
  ],
  towel: [
    "towel",
    "bath towel",
    "hand towel",
    "cloth",
    "fabric",
    "linen",
    "bath linen",
    "terrycloth",
    "washcloth",
    "rag",
    "napkin",
  ],
};

const OBJECT_LABEL_KEYS: Record<SupportedObjectId, string> = {
  shoes: "missionItemShoes",
  "coffee-mug": "missionItemCoffeeMug",
  "water-bottle": "missionItemWaterBottle",
  toilet: "missionItemToilet",
  book: "missionItemBook",
  plant: "missionItemPlant",
  plate: "missionItemPlate",
  backpack: "missionItemBackpack",
  headphones: "missionItemHeadphones",
  toothbrush: "missionItemToothbrush",
  fridge: "missionItemFridge",
  keys: "missionItemKeys",
  lamp: "missionItemLamp",
  "tv-remote": "missionItemTvRemote",
  stove: "missionItemStove",
  "lotion-bottle": "missionItemLotionBottle",
  towel: "missionItemTowel",
};

export function isSupportedObjectId(value: string): value is SupportedObjectId {
  return SUPPORTED_OBJECT_IDS.includes(value as SupportedObjectId);
}

export function getObjectLabel(objectId: string) {
  if (!isSupportedObjectId(objectId)) return objectId;

  return t(OBJECT_LABEL_KEYS[objectId]);
}

export function getObjectTargetForAlarm(alarm: Alarm) {
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const selectedObjectIds =
    missionSettings?.objectHunt?.selectedObjectIds ?? SUPPORTED_OBJECT_IDS;
  const supportedSelection = selectedObjectIds.filter(isSupportedObjectId);
  const eligibleObjectIds = supportedSelection.length
    ? supportedSelection
    : [...SUPPORTED_OBJECT_IDS];
  const seed = `${alarm.id}:${alarm.nextFireDateISO ?? "unscheduled"}`;
  const targetId = seededRandomPick(eligibleObjectIds, seed);

  return {
    targetId,
    targetLabel: getObjectLabel(targetId),
  };
}

export function normalizeVisionLabel(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export function labelMatchesSynonym(label: string, synonyms: string[]) {
  const normalizedLabel = normalizeVisionLabel(label);
  const labelParts = normalizedLabel
    .split(",")
    .map((part) => normalizeVisionLabel(part));

  return synonyms.some((synonym) => {
    const normalizedSynonym = normalizeVisionLabel(synonym);

    return (
      normalizedLabel === normalizedSynonym ||
      normalizedLabel.includes(normalizedSynonym) ||
      labelParts.some((part) => part === normalizedSynonym)
    );
  });
}
