export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://uni-me.aw1.workers.dev"
).replace(/\/+$/, "");

export const CATEGORY_SEO_MAP: Record<string, { title: string; description: string }> = {
  "electronics-iot": {
    title: "Electronics & IoT Component Prices in Sri Lanka | UniMe",
    description:
      "Compare Sri Lankan LKR store prices and tracked stock for ESP32, Arduino, sensors, motor drivers, OLED displays, and university prototyping parts.",
  },
  "laptop-accessories": {
    title: "Laptop & Desktop Accessory Prices in Sri Lanka | UniMe",
    description:
      "Compare Sri Lankan LKR store prices for NVMe SSDs, DDR4 and DDR5 laptop RAM, USB-C hubs, mechanical keyboards, mice, and GaN chargers.",
  },
  "project-kits-lab": {
    title: "Project Kits & Lab Gear Prices in Sri Lanka | UniMe",
    description:
      "Compare Sri Lankan LKR store prices for Arduino starter kits, 4WD robotics chassis, multimeters, soldering stations, and Casio calculators.",
  },
  "campus-p2p": {
    title: "Campus Buy & Sell Preview (v1.1) | UniMe",
    description:
      "Preview the planned UniMe Campus Buy & Sell marketplace for verified university students in Sri Lanka to trade used laptops and project gear.",
  },
};

type ProductSeoMeta = {
  shortName: string;
  description?: string;
};

/**
 * Curated short model names (preserving brand, model, and distinguishing variant tokens)
 * and approved full-sentence descriptions for the UniMe catalog.
 * Full product names remain in the visible H1 on each item page.
 */
export const PRODUCT_SEO_MAP: Record<string, ProductSeoMeta> = {
  "esp32-devkit-v1-30pin": {
    shortName: "ESP32 DevKit V1 30-Pin",
    description:
      "Compare Sri Lankan store LKR prices, verified listings, and stock for the ESP32 DevKit V1 30-pin Wi-Fi and Bluetooth board on UniMe.",
  },
  "arduino-uno-r3-ch340": {
    shortName: "Arduino Uno R3 CH340G",
    description:
      "Compare Sri Lankan store LKR prices, verified listings, and stock for the Arduino Uno R3-compatible CH340G board with USB cable on UniMe.",
  },
  "arduino-uno-starter-kit-rfid": {
    shortName: "Arduino Uno R3 RFID Starter Kit",
    description:
      "Compare Sri Lankan store LKR prices and tracked stock for the Ultimate Arduino Uno R3 RFID starter learning kit with 30+ lab parts on UniMe.",
  },
  "kingston-nv2-500gb-nvme": {
    shortName: "Kingston NV2 500GB SSD",
    description:
      "Compare Sri Lankan store LKR prices and tracked stock for the Kingston NV2 500GB PCIe 4.0 NVMe M.2 2280 laptop SSD across local shops.",
  },
  "arduino-nano-v3-usb-c": {
    shortName: "Arduino Nano V3 USB-C",
  },
  "raspberry-pi-5-8gb": {
    shortName: "Raspberry Pi 5 8GB",
  },
  "hc-sr04-ultrasonic-sensor": {
    shortName: "HC-SR04 Ultrasonic Sensor",
  },
  "dht22-am2302-temp-humidity": {
    shortName: "DHT22 AM2302 Sensor",
  },
  "l298n-dual-motor-driver": {
    shortName: "L298N Motor Driver Module",
  },
  "oled-096-i2c-ssd1306": {
    shortName: '0.96" OLED I2C SSD1306',
  },
  "sg90-micro-servo-9g": {
    shortName: "SG90 9g Micro Servo",
  },
  "breadboard-830-jumper-bundle": {
    shortName: "MB-102 830 Breadboard Kit",
  },
  "crucial-16gb-ddr4-3200-sodimm": {
    shortName: "Crucial 16GB DDR4-3200 RAM",
  },
  "logitech-m185-wireless-mouse": {
    shortName: "Logitech M185 Wireless Mouse",
  },
  "ugreen-6-in-1-usbc-hub": {
    shortName: "UGREEN 6-in-1 USB-C Hub",
  },
  "redragon-k552-kumara-tkl": {
    shortName: "Redragon K552 Kumara TKL",
  },
  "baseus-65w-gan-usbc-charger": {
    shortName: "Baseus 65W GaN5 Pro Charger",
  },
  "deepcool-n180-cooling-pad": {
    shortName: "DeepCool N180 Cooling Pad",
  },
  "logitech-c270-hd-webcam": {
    shortName: "Logitech C270 HD Webcam",
  },
  "4wd-smart-robot-car-chassis": {
    shortName: "4WD Robot Car Chassis Kit",
  },
  "digital-multimeter-xl830l": {
    shortName: "XL830L Digital Multimeter",
  },
  "soldering-iron-60w-adjustable-kit": {
    shortName: "60W Soldering Iron Kit",
  },
  "usb-logic-analyzer-8ch-24mhz": {
    shortName: "8ch 24MHz USB Logic Analyzer",
  },
  "casio-fx-991cw-calculator": {
    shortName: "Casio fx-991CW Calculator",
  },
  "rj45-crimping-lan-tester-kit": {
    shortName: "RJ45 Crimper & LAN Tester",
  },
  "esp8266-nodemcu-v3": {
    shortName: "NodeMCU ESP8266 V3 CH340",
  },
  "raspberry-pi-pico-w": {
    shortName: "Raspberry Pi Pico W",
  },
  "stm32f103c8t6-blue-pill": {
    shortName: "STM32F103C8T6 Blue Pill",
  },
  "arduino-mega-2560-r3": {
    shortName: "Arduino Mega 2560 R3 CH340",
  },
  "mpu6050-gyro-accelerometer": {
    shortName: "MPU-6050 6-Axis IMU Module",
  },
  "bmp280-barometric-pressure": {
    shortName: "BMP280 Pressure Sensor",
  },
  "rc522-rfid-reader-kit": {
    shortName: "MFRC-522 RFID Reader Kit",
  },
  "relay-module-4ch-5v": {
    shortName: "5V 4-Channel Relay Module",
  },
  "lm2596-buck-converter": {
    shortName: "LM2596 3A Buck Converter",
  },
  "lcd-1602-i2c-blue": {
    shortName: "16x2 I2C LCD Display",
  },
  "samsung-980-1tb-nvme": {
    shortName: "Samsung 980 1TB NVMe SSD",
  },
  "kingston-fury-16gb-ddr5-5600-sodimm": {
    shortName: "Kingston FURY 16GB DDR5 RAM",
  },
  "sandisk-ultra-flair-128gb-usb3": {
    shortName: "SanDisk Ultra Flair 128GB",
  },
  "wd-elements-1tb-portable-hdd": {
    shortName: "WD Elements 1TB Portable HDD",
  },
  "anker-powercore-20000mah-pd": {
    shortName: "Anker PowerCore 20000mAh PD",
  },
  "logitech-mk270r-wireless-combo": {
    shortName: "Logitech MK270r Wireless Kit",
  },
  "hyperx-cloud-stinger-2-headset": {
    shortName: "HyperX Cloud Stinger 2 Core",
  },
  "msi-pro-mp243x-24-ips-100hz": {
    shortName: 'MSI PRO MP243X 23.8" Monitor',
  },
  "tp-link-archer-t3u-ac1300-usb": {
    shortName: "TP-Link Archer T3U AC1300",
  },
  "ugreen-cat6-ethernet-cable-5m": {
    shortName: "UGREEN Cat6 5m LAN Cable",
  },
  "arduino-37-in-1-sensor-kit": {
    shortName: "37-in-1 Arduino Sensor Kit",
  },
  "dc-bench-power-supply-30v-5a": {
    shortName: "30V 5A DC Bench Power Supply",
  },
  "18650-li-ion-cell-bms-2s-pack": {
    shortName: "2x 18650 Li-Ion 2S BMS Pack",
  },
  "raspberry-pi-camera-module-v2": {
    shortName: "Raspberry Pi Camera V2 8MP",
  },
  "esp32-cam-ov2640-mb-programmer": {
    shortName: "ESP32-CAM OV2640 + MB Shield",
  },
  "precision-screwdriver-set-115-in-1": {
    shortName: "115-in-1 Precision Drivers",
  },
  "hot-glue-gun-60w-sticks-pack": {
    shortName: "60W Hot Glue Gun + 10 Sticks",
  },
  "tp-link-tl-sg105-5port-gigabit-switch": {
    shortName: "TP-Link TL-SG105 5-Port",
  },
  "digital-vernier-caliper-150mm": {
    shortName: "150mm Digital Vernier Caliper",
  },
};

/**
 * Trims clean words without ever appending an ellipsis so metadata never cuts mid-token.
 */
function trimCleanWords(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  const words = normalized.split(" ");
  let out = "";
  for (const word of words) {
    const next = out ? `${out} ${word}` : word;
    if (next.length > maxLen) break;
    out = next;
  }
  const cleaned = (out || normalized.slice(0, maxLen)).replace(/[\s,;:\-–—(+/&]+$/g, "");
  return cleaned;
}

/**
 * Derives a compact model name without parenthetical fluff or literal ellipses.
 */
export function resolveShortProductName(name: string, slug?: string): string {
  if (slug && PRODUCT_SEO_MAP[slug]?.shortName) {
    return PRODUCT_SEO_MAP[slug].shortName;
  }
  const clean = name.replace(/\s+/g, " ").trim();
  if (clean.length <= 32) return clean;
  const withoutParens = clean.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  if (withoutParens.length <= 32) return withoutParens;
  return trimCleanWords(withoutParens, 32);
}

/**
 * Builds a complete product page title <= 60 characters with zero ellipses.
 */
export function buildProductTitle(name: string, slug?: string): string {
  const shortModel = resolveShortProductName(name, slug);

  const preferred = `${shortModel} Price in Sri Lanka | UniMe`;
  if (preferred.length <= 60) return preferred;

  const compact = `${shortModel} Price Sri Lanka | UniMe`;
  if (compact.length <= 60) return compact;

  const market = `${shortModel} Sri Lanka | UniMe`;
  if (market.length <= 60) return market;

  return `${trimCleanWords(shortModel, 34)} Price Sri Lanka | UniMe`;
}

/**
 * Builds a complete, single-sentence product meta description <= 155 characters
 * with no baked-in snapshot price and zero template-inserted ellipses.
 */
export function buildProductDescription(params: {
  name: string;
  slug?: string;
  categoryShortName?: string;
  shortSpecs?: string;
}): string {
  if (params.slug && PRODUCT_SEO_MAP[params.slug]?.description) {
    return PRODUCT_SEO_MAP[params.slug].description!;
  }

  const cleanFull = params.name.replace(/\s+/g, " ").trim();
  const detailedSentence = `Compare Sri Lankan store LKR prices and tracked stock for the ${cleanFull} across local tech shops on UniMe.`;
  if (detailedSentence.length <= 155) {
    return detailedSentence;
  }

  const fullSentence = `Compare Sri Lankan store LKR prices and tracked stock for the ${cleanFull} on UniMe.`;
  if (fullSentence.length <= 155) {
    return fullSentence;
  }

  const shortModel = resolveShortProductName(cleanFull, params.slug);
  const shortSentence = `Compare Sri Lankan store LKR prices and tracked stock for the ${shortModel} across local tech shops on UniMe.`;
  if (shortSentence.length <= 155) {
    return shortSentence;
  }

  return `Compare Sri Lankan store LKR prices for the ${trimCleanWords(shortModel, 95)} on UniMe.`;
}

/**
 * Builds a complete category page title <= 60 characters with zero ellipses.
 */
export function buildCategoryTitle(category: {
  slug?: string;
  name: string;
  shortName: string;
}): string {
  if (category.slug && CATEGORY_SEO_MAP[category.slug]) {
    return CATEGORY_SEO_MAP[category.slug].title;
  }

  const fullName = category.name.replace(/\s+/g, " ").trim();
  const preferred = `${fullName} Prices in Sri Lanka | UniMe`;
  if (preferred.length <= 60) return preferred;

  const shortName = category.shortName.replace(/\s+/g, " ").trim();
  const shortPreferred = `${shortName} Prices in Sri Lanka | UniMe`;
  if (shortPreferred.length <= 60) return shortPreferred;

  return `${trimCleanWords(shortName, 31)} Prices Sri Lanka | UniMe`;
}

/**
 * Builds a complete category meta description <= 155 characters with zero ellipses.
 */
export function buildCategoryDescription(category: {
  slug?: string;
  name: string;
  description: string;
}): string {
  if (category.slug && CATEGORY_SEO_MAP[category.slug]) {
    return CATEGORY_SEO_MAP[category.slug].description;
  }

  const clean = category.description.replace(/\s+/g, " ").trim();
  if (clean.length <= 155) return clean;
  return `Compare Sri Lankan store prices and tracked stock across ${category.name} on UniMe.`;
}

/**
 * Escapes reserved XML characters in sitemap values.
 */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
