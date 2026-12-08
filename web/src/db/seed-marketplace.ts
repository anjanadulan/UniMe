import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import {
  catalogOffers,
  catalogProducts,
  catalogVendors,
  marketplaceCategories,
} from "./schema";

export const MARKETPLACE_CATEGORIES = [
  {
    slug: "electronics-iot",
    name: "Electronics & IoT Components",
    shortName: "Electronics & IoT",
    description:
      "Microcontrollers, sensors, motor drivers, displays, and prototyping gear tracked across Sri Lankan electronics stores.",
    kind: "catalog",
    sortOrder: 1,
  },
  {
    slug: "laptop-accessories",
    name: "Laptop & Desktop Accessories",
    shortName: "Laptop & Desktop",
    description:
      "NVMe SSDs, laptop RAM, USB-C hubs, mechanical keyboards, mice, GaN chargers, and study-desk essentials.",
    kind: "catalog",
    sortOrder: 2,
  },
  {
    slug: "project-kits-lab",
    name: "Project Kits & Lab Gear",
    shortName: "Project Kits & Lab",
    description:
      "Robotics chassis kits, multimeters, soldering stations, logic analyzers, networking crimpers, and scientific calculators.",
    kind: "catalog",
    sortOrder: 3,
  },
  {
    slug: "campus-p2p",
    name: "Campus Buy & Sell (P2P)",
    shortName: "Campus P2P",
    description:
      "Verified student-to-student marketplace for used laptops, parts, and semester project kits with safe campus meetups.",
    kind: "p2p",
    sortOrder: 4,
  },
] as const;

export const MARKETPLACE_VENDORS = [
  {
    slug: "tronic-lk",
    name: "Tronic.lk",
    websiteUrl: "https://tronic.lk",
    city: "Colombo",
    specialty: "electronics",
    parserType: "jsonld",
  },
  {
    slug: "duino-lk",
    name: "Duino.lk",
    websiteUrl: "https://www.duino.lk",
    city: "Colombo",
    specialty: "electronics",
    parserType: "woocommerce",
  },
  {
    slug: "alphatronic-lk",
    name: "Alphatronic.lk",
    websiteUrl: "https://alphatronic.lk",
    city: "Colombo",
    specialty: "electronics",
    parserType: "woocommerce",
  },
  {
    slug: "lankatronics",
    name: "LankaTronics",
    websiteUrl: "https://www.lankatronics.com",
    city: "Colombo",
    specialty: "electronics",
    parserType: "jsonld",
  },
  {
    slug: "nanotek",
    name: "Nanotek",
    websiteUrl: "https://www.nanotek.lk",
    city: "Dehiwala",
    specialty: "accessories",
    parserType: "jsonld",
  },
  {
    slug: "barclays",
    name: "Barclays",
    websiteUrl: "https://www.barclays.lk",
    city: "Colombo 04",
    specialty: "accessories",
    parserType: "jsonld",
  },
  {
    slug: "sense-lk",
    name: "Sense.lk",
    websiteUrl: "https://www.sense.lk",
    city: "Colombo 04",
    specialty: "accessories",
    parserType: "jsonld",
  },
  {
    slug: "redline",
    name: "Redline Tech",
    websiteUrl: "https://www.redlinetech.lk",
    city: "Colombo 04",
    specialty: "accessories",
    parserType: "jsonld",
  },
] as const;

type ProductSeed = {
  categorySlug: string;
  slug: string;
  name: string;
  brand: string;
  imageUrl?: string;
  shortSpecs: string;
  tags: string[];
  isPopular: boolean;
  offers: Array<{
    vendorSlug: string;
    priceLkr: number;
    inStock: boolean;
    productUrl: string;
  }>;
};

export const PRODUCT_IMAGE_URLS: Record<string, string> = {
  "esp32-devkit-v1-30pin":
    "https://plastibytes.com/storage/catalogue/esp32-devkit-v1-30pin/2.webp",
  "arduino-uno-r3-ch340":
    "https://plastibytes.com/storage/catalogue/arduino-uno-r3/3.webp",
  "arduino-nano-v3-usb-c":
    "https://plastibytes.com/storage/catalogue/arduino-nano-v3/4.webp",
  "raspberry-pi-5-8gb":
    "https://digitalelectronics.lk/wp-content/uploads/2025/09/PI5-8GB.jpg",
  "hc-sr04-ultrasonic-sensor":
    "https://static-01.daraz.lk/p/1923f4a5003694f82dbe54227246b19b.jpg",
  "dht22-am2302-temp-humidity":
    "http://www.senith.lk/media/2026/02/dht22%20red.png",
  "l298n-dual-motor-driver":
    "https://plastibytes.com/storage/catalogue/l298n-driver/2.webp",
  "oled-096-i2c-ssd1306":
    "https://shop.silocitylabs.com/cdn/shop/files/61jh1hqIvdL._AC_SL1500.jpg?v=1730823907",
  "sg90-micro-servo-9g":
    "https://plastibytes.com/storage/catalogue/sg90-servo/2.webp",
  "breadboard-830-jumper-bundle":
    "https://plastibytes.com/storage/catalogue/breadboard-830/2.webp",
  "kingston-nv2-500gb-nvme":
    "https://www.tulipcom.lk/public/dbimages/product/1671781399_pdt_1.jpg",
  "crucial-16gb-ddr4-3200-sodimm":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTUVdO9QcAMwYlbiHEOOjVAF_L-X4jmtJ4dQgORYNtAzf9ViKXmFC_CZIs&s=10",
  "logitech-m185-wireless-mouse":
    "https://static-01.daraz.lk/p/d3c6e10451cf40263f5c2d594b43bce0.jpg",
  "ugreen-6-in-1-usbc-hub":
    "https://ugreen.lk/wp-content/uploads/2025/10/UGREEN-7-In-1-Type-C-Hub-Type-C-to-2USB30-HDMI-RJ45-SDTF-PD-port-CM512-60515-1-Year-Warranty-ugreenlk_-scaled.webp",
  "redragon-k552-kumara-tkl":
    "https://www.redragon.in/cdn/shop/files/LED_Rainbow_Backlit_Wired_Keyboard.jpg?v=1748604744&width=1500",
  "baseus-65w-gan-usbc-charger":
    "https://m.media-amazon.com/images/I/51pFi9tUyzL._AC_UF1000,1000_QL80_.jpg",
  "deepcool-n180-cooling-pad":
    "https://cdn.deepcool.com/public/ProductFile/DEEPCOOL/Cooling/LaptopCoolers/N180_FS/Gallery/800X800/06.jpg?auto=format,compress&q=90",
  "logitech-c270-hd-webcam":
    "https://img.drz.lazcdn.com/static/lk/p/a58f9e5e06ef674f625207ca6a46f18b.jpg_720x720q80.jpg",
  "4wd-smart-robot-car-chassis":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRT34pxMipazbtVChN4KItOig4o2B0OTfeHH3Rpw4pBCOf4WhIxYAzOTVsd&s=10",
  "digital-multimeter-xl830l":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQxrscMDEIdQpTCvRky8cIMU410mGtOf-rHk6IQRVgRd9lIYJcfU8slcM72&s=10",
  "soldering-iron-60w-adjustable-kit":
    "https://static-01.daraz.lk/p/580f862c1c870e341d2db51dd1f6deaf.png",
  "usb-logic-analyzer-8ch-24mhz":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTbg4kJ2PQtkTFjXStXye8xpOWheeKxnXr9p27T4tKtchrpOokJL5Yk4jc&s=10",
  "casio-fx-991cw-calculator":
    "https://static-01.daraz.lk/p/b13b969d97defff26821d363a9f532f3.png",
  "rj45-crimping-lan-tester-kit":
    "https://img.drz.lazcdn.com/g/kf/Sc86af01ef8914ba182a2e68df1db94b4O.jpg_960x960q80.jpg_.webp",
  "esp8266-nodemcu-v3":
    "https://www.duino.lk/wp-content/uploads/2022/01/Nodemcu-Wi-Fi-Board-based-ESP8266-CP2102-1-www.duino_.lk_.jpg",
  "raspberry-pi-pico-w":
    "https://cdn-shop.adafruit.com/970x728/5544-02.jpg",
  "stm32f103c8t6-blue-pill":
    "https://www.voltaat.com/cdn/shop/files/voltaat-blue-pill-stm32f103c8t6-development-board-1203630919.jpg?v=1762562824",
  "arduino-mega-2560-r3":
    "https://store.arduino.cc/cdn/shop/files/A000067_00.front_934x700.jpg?v=1727098253",
  "mpu6050-gyro-accelerometer":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTrm804rMDgUxFNIqvON0K3XAQAhrU0h3DXAIytcIUaADpZgUTFym8ysR8&s=10",
  "bmp280-barometric-pressure":
    "https://shillehtek.com/cdn/shop/files/2_cefb96fd-7d8f-4969-a23b-b3570842b444.jpg?v=1766204942&width=1200",
  "rc522-rfid-reader-kit":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcStoD07yFTLzT53XR2IWqtqNASUtyJ7Ptm5iIGyVtRdGYtTKkv9ake-FrU&s=10",
  "relay-module-4ch-5v":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS_j02uko8yvANEgYgWJIbngRb9VxiFKHR_o3VN5amHj2gtwCQfpE88Dhn3&s=10",
  "lm2596-buck-converter":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTB9ESnGWMrUGrJoKevYH6smr-qB6p2VBJ7Yp7Ef2VBbubHA9dpHGXvbZ7J&s=10",
  "lcd-1602-i2c-blue":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSi633KBjd-Y8a2A_41jlDowgpgw8o2XOTnRZqqVDVQC6kTAdSiR9QuDNj2&s=10",
  "samsung-980-1tb-nvme":
    "https://redtech.lk/wp-content/uploads/2022/03/1TB-Samsung-980-Series-2280-M.2-NVME-SSD-3.png",
  "kingston-fury-16gb-ddr5-5600-sodimm":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQPEIo_dg8EvkLOM8UvRRB5pbMYiKjKi-XN9Ju4qmStjJu5ifIijZqICIw&s=10",
  "sandisk-ultra-flair-128gb-usb3":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQinGJx9XrKLRAb0q5yt7QmCIcftu4vyxiGS079mmd18B1ycTJZaDxmzgQJ&s=10",
  "wd-elements-1tb-portable-hdd":
    "https://www.theodist.com/Images/ProductImages/Medium/WDEL1TB_2.jpg",
  "anker-powercore-20000mah-pd":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTMXjjQVE7luELggwMaHqEZtLoz5_x_IuiimqNwqCXZsumIjA6Zu0t6SP7H&s=10",
  "logitech-mk270r-wireless-combo":
    "https://static-01.daraz.lk/p/46d3ba52f2b0b23c8b7bf36de368f795.jpg",
  "hyperx-cloud-stinger-2-headset":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTHRMsdae1YlpAlrJ3Kko9XPPWWUALkf5xca4Dw6mH62eATbEdnOojBNeE&s=10",
  "msi-pro-mp243x-24-ips-100hz":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ0As5kKWQjf2hU7UKYm5SlyzXk9KioVzqI5nfVMb222eTEYcnrdD9Hn3U&s=10",
  "tp-link-archer-t3u-ac1300-usb":
    "https://ugreen.lk/wp-content/uploads/2025/10/UGREEN-30-Meter-Cat-6-UTP-Ethernet-CableBlack-20168-1-Year-Warranty-ugreenlk_.webp",
  "ugreen-cat6-ethernet-cable-5m":
    "https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Patch_cable_with_RJ45_connector.jpg/960px-Patch_cable_with_RJ45_connector.jpg",
  "arduino-37-in-1-sensor-kit":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTB1ex8uH3cVcnAETVZgzQs5NI3I95_0qy8d_QQtW7RiHzUcLkMVTG_k9-q&s=10",
  "arduino-uno-starter-kit-rfid":
    "https://digitalelectronics.lk/wp-content/uploads/2025/09/SK1.jpg",
  "dc-bench-power-supply-30v-5a":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRhUHjbolDISaicG-a4hXymDSQTM-8iInNIAEB84HPwF_wsCE5LLKFHrQo&s=10",
  "18650-li-ion-cell-bms-2s-pack":
    "https://www.duino.lk/wp-content/uploads/2023/03/ML-2155.jpg",
  "raspberry-pi-camera-module-v2":
    "https://projects-static.raspberrypi.org/projects/getting-started-with-picamera/9aeb5ca06297d9c3d14d3d2d3e36bf5cd8c6466b/en/images/pi-camera-attached.jpg",
  "esp32-cam-ov2640-mb-programmer":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSq2dPEuoan8irc6jc_yB1ireYicuwAFvbZc1ncotuIX-wJ7IGElOa64oDC&s=10",
  "precision-screwdriver-set-115-in-1":
    "https://laz-img-sg.alicdn.com/p/34b0dc37b90b3cc7382de3156c5db034.jpg",
  "hot-glue-gun-60w-sticks-pack":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmAu7Qh5FoBf8woWXJMo9pKhw7Ra06fy_l7u5kcsZXyL7dVct4RsC6i994&s=10",
  "tp-link-tl-sg105-5port-gigabit-switch":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSWo_FEKrzdm-phc58vqisRDHjM64Sg_bZhbPB4tf20SL6yiVZYigA7GfiS&s=10",
  "digital-vernier-caliper-150mm":
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSbuQ1XhdfLFO5HBR7ViQZSaeX43oBErRWLPLsCu96A6aY1JnzhibpLV4kE&s=10",
};

export const MARKETPLACE_PRODUCTS: ProductSeed[] = [
  // Electronics & IoT Components
  {
    categorySlug: "electronics-iot",
    slug: "esp32-devkit-v1-30pin",
    name: "ESP32 DevKit V1 (30-Pin Wi-Fi + BLE)",
    brand: "Espressif",
    shortSpecs: "Dual-core 240MHz, Wi-Fi 802.11 b/g/n, Bluetooth 4.2, CP2102 USB-UART, 30 GPIO",
    tags: ["esp32", "wifi", "iot", "microcontroller", "ble"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 1350, inStock: true, productUrl: "https://www.duino.lk/?s=esp32+devkit" },
      { vendorSlug: "tronic-lk", priceLkr: 1630, inStock: true, productUrl: "https://tronic.lk/product/nodemcu-esp32-dev-board-microusb-30-pin-wifi-bluetooth-" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1550, inStock: true, productUrl: "https://alphatronic.lk/?s=esp32" },
      { vendorSlug: "lankatronics", priceLkr: 1490, inStock: true, productUrl: "https://www.lankatronics.com/?s=esp32" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "arduino-uno-r3-ch340",
    name: "Arduino Uno R3 Compatible (CH340G + Cable)",
    brand: "Arduino Compatible",
    shortSpecs: "ATmega328P 16MHz, 14 digital I/O, 6 analog inputs, 5V logic, USB-B cable included",
    tags: ["arduino", "uno", "atmega328p", "beginner", "iot"],
    isPopular: true,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 1150, inStock: true, productUrl: "https://tronic.lk/product/arduino-uno-normal-development-board-with-usb-cable" },
      { vendorSlug: "duino-lk", priceLkr: 1500, inStock: true, productUrl: "https://www.duino.lk/?s=arduino+uno" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1590, inStock: true, productUrl: "https://alphatronic.lk/?s=arduino+uno" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "arduino-nano-v3-usb-c",
    name: "Arduino Nano V3.0 (ATmega328P USB-C)",
    brand: "Arduino Compatible",
    shortSpecs: "Compact breadboard-ready ATmega328P, 5V, CH340 USB-C, 8 analog inputs",
    tags: ["arduino", "nano", "compact", "breadboard"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 1150, inStock: true, productUrl: "https://www.duino.lk/?s=arduino+nano" },
      { vendorSlug: "tronic-lk", priceLkr: 1200, inStock: true, productUrl: "https://tronic.lk/search?q=arduino+nano" },
      { vendorSlug: "lankatronics", priceLkr: 1250, inStock: true, productUrl: "https://www.lankatronics.com/?s=arduino+nano" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "raspberry-pi-5-8gb",
    name: "Raspberry Pi 5 (8GB RAM)",
    brand: "Raspberry Pi",
    shortSpecs: "Broadcom BCM2712 quad-core Arm Cortex-A76 2.4GHz, dual 4K HDMI, PCIe 2.0, Wi-Fi 5",
    tags: ["raspberry-pi", "sbc", "linux", "edge-ai"],
    isPopular: true,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 31500, inStock: true, productUrl: "https://tronic.lk/search?q=raspberry+pi+5" },
      { vendorSlug: "duino-lk", priceLkr: 32500, inStock: true, productUrl: "https://www.duino.lk/?s=raspberry+pi+5" },
      { vendorSlug: "alphatronic-lk", priceLkr: 33900, inStock: false, productUrl: "https://alphatronic.lk/?s=raspberry+pi+5" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "hc-sr04-ultrasonic-sensor",
    name: "HC-SR04 Ultrasonic Distance Sensor",
    brand: "Generic",
    shortSpecs: "2cm–400cm ranging, 5V DC, 3mm accuracy, standard 4-pin trigger/echo interface",
    tags: ["sensor", "ultrasonic", "robotics", "distance"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 240, inStock: true, productUrl: "https://www.duino.lk/?s=hc-sr04" },
      { vendorSlug: "tronic-lk", priceLkr: 260, inStock: true, productUrl: "https://tronic.lk/search?q=hc-sr04" },
      { vendorSlug: "alphatronic-lk", priceLkr: 280, inStock: true, productUrl: "https://alphatronic.lk/?s=hc-sr04" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "dht22-am2302-temp-humidity",
    name: "DHT22 (AM2302) Digital Temp & Humidity Sensor",
    brand: "Aosong",
    shortSpecs: "-40°C to 80°C (±0.5°C), 0–100% RH (±2%), 3.3V–5V single-wire digital output",
    tags: ["sensor", "temperature", "humidity", "iot", "agriculture"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 950, inStock: true, productUrl: "https://tronic.lk/search?q=dht22" },
      { vendorSlug: "duino-lk", priceLkr: 990, inStock: true, productUrl: "https://www.duino.lk/?s=dht22" },
      { vendorSlug: "lankatronics", priceLkr: 1050, inStock: true, productUrl: "https://www.lankatronics.com/?s=dht22" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "l298n-dual-motor-driver",
    name: "L298N Dual H-Bridge Motor Driver Module",
    brand: "STMicro / Module",
    shortSpecs: "Drives 2 DC motors or 1 stepper, 5V–35V motor supply, 2A per channel, onboard 5V reg",
    tags: ["motor", "driver", "robotics", "l298n"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 480, inStock: true, productUrl: "https://www.duino.lk/?s=l298n" },
      { vendorSlug: "tronic-lk", priceLkr: 520, inStock: true, productUrl: "https://tronic.lk/search?q=l298n" },
      { vendorSlug: "alphatronic-lk", priceLkr: 550, inStock: true, productUrl: "https://alphatronic.lk/?s=l298n" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "oled-096-i2c-ssd1306",
    name: '0.96" OLED I2C Display Module (128×64 SSD1306)',
    brand: "Generic",
    shortSpecs: "128×64 monochrome OLED, 4-pin I2C (3.3V–5V), high-contrast crisp UI for ESP32/Arduino",
    tags: ["display", "oled", "i2c", "ssd1306"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 850, inStock: true, productUrl: "https://tronic.lk/search?q=0.96+oled" },
      { vendorSlug: "duino-lk", priceLkr: 890, inStock: true, productUrl: "https://www.duino.lk/?s=oled+128x64" },
      { vendorSlug: "alphatronic-lk", priceLkr: 950, inStock: true, productUrl: "https://alphatronic.lk/?s=oled" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "sg90-micro-servo-9g",
    name: "SG90 9g Micro Servo Motor (180°)",
    brand: "TowerPro",
    shortSpecs: "4.8V–6V, 1.8 kg·cm torque, 180° rotation, nylon gears + horns included",
    tags: ["servo", "motor", "robotics", "sg90"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 360, inStock: true, productUrl: "https://www.duino.lk/?s=sg90" },
      { vendorSlug: "tronic-lk", priceLkr: 390, inStock: true, productUrl: "https://tronic.lk/search?q=sg90" },
      { vendorSlug: "lankatronics", priceLkr: 410, inStock: true, productUrl: "https://www.lankatronics.com/?s=sg90" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "breadboard-830-jumper-bundle",
    name: "MB-102 830-Point Breadboard + 65 Jumper Wires",
    brand: "Generic",
    shortSpecs: "Full-size 830 tie-point solderless breadboard with dual power rails + M-M jumper pack",
    tags: ["breadboard", "jumper", "prototyping", "lab"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 690, inStock: true, productUrl: "https://tronic.lk/search?q=breadboard+830" },
      { vendorSlug: "duino-lk", priceLkr: 720, inStock: true, productUrl: "https://www.duino.lk/?s=breadboard+830" },
      { vendorSlug: "alphatronic-lk", priceLkr: 750, inStock: true, productUrl: "https://alphatronic.lk/?s=breadboard" },
    ],
  },

  // Laptop & Desktop Accessories
  {
    categorySlug: "laptop-accessories",
    slug: "kingston-nv2-500gb-nvme",
    name: "Kingston NV2 500GB PCIe 4.0 NVMe M.2 SSD",
    brand: "Kingston",
    shortSpecs: "M.2 2280, up to 3,500 MB/s read, 2,100 MB/s write, ideal laptop OS & IDE upgrade",
    tags: ["ssd", "nvme", "storage", "laptop-upgrade"],
    isPopular: true,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 13500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=kingston+nv2+500gb" },
      { vendorSlug: "barclays", priceLkr: 13900, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=kingston+nv2+500gb" },
      { vendorSlug: "sense-lk", priceLkr: 14200, inStock: true, productUrl: "https://www.sense.lk/?s=kingston+nv2+500gb" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "crucial-16gb-ddr4-3200-sodimm",
    name: "Crucial 16GB DDR4-3200 Laptop RAM (SO-DIMM)",
    brand: "Crucial",
    shortSpecs: "16GB DDR4 3200MHz CL22, 1.2V 260-pin SO-DIMM — great for Docker, Android Studio & VMs",
    tags: ["ram", "ddr4", "sodimm", "laptop-upgrade"],
    isPopular: true,
    offers: [
      { vendorSlug: "barclays", priceLkr: 11800, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=crucial+16gb+ddr4" },
      { vendorSlug: "nanotek", priceLkr: 12000, inStock: true, productUrl: "https://www.nanotek.lk/search?q=16gb+ddr4+3200+laptop" },
      { vendorSlug: "redline", priceLkr: 12500, inStock: true, productUrl: "https://www.redlinetech.lk/?s=16gb+ddr4+laptop" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "logitech-m185-wireless-mouse",
    name: "Logitech M185 Wireless Optical Mouse",
    brand: "Logitech",
    shortSpecs: "2.4GHz nano USB receiver, 1000 DPI, 12-month AA battery life, ambidextrous compact shape",
    tags: ["mouse", "wireless", "logitech", "student"],
    isPopular: true,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 3850, inStock: true, productUrl: "https://www.sense.lk/?s=logitech+m185" },
      { vendorSlug: "barclays", priceLkr: 3950, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=logitech+m185" },
      { vendorSlug: "nanotek", priceLkr: 4100, inStock: true, productUrl: "https://www.nanotek.lk/search?q=logitech+m185" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "ugreen-6-in-1-usbc-hub",
    name: "UGREEN 6-in-1 USB-C Hub (4K HDMI + 100W PD)",
    brand: "UGREEN",
    shortSpecs: "4K HDMI, 3× USB 3.0, SD/TF card reader, 100W Power Delivery passthrough, aluminum body",
    tags: ["usb-c", "hub", "hdmi", "macbook", "ultrabook"],
    isPopular: true,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 7900, inStock: true, productUrl: "https://www.sense.lk/?s=ugreen+usb-c+hub" },
      { vendorSlug: "barclays", priceLkr: 8400, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=ugreen+usb+c+hub" },
      { vendorSlug: "redline", priceLkr: 8500, inStock: true, productUrl: "https://www.redlinetech.lk/?s=ugreen+hub" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "redragon-k552-kumara-tkl",
    name: "Redragon K552 Kumara Mechanical Keyboard (TKL)",
    brand: "Redragon",
    shortSpecs: "87-key tenkeyless, hot-swappable Outemu Red/Blue switches, metal top plate, backlit",
    tags: ["keyboard", "mechanical", "tkl", "coding"],
    isPopular: true,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 11500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=redragon+k552" },
      { vendorSlug: "redline", priceLkr: 11900, inStock: true, productUrl: "https://www.redlinetech.lk/?s=redragon+k552" },
      { vendorSlug: "sense-lk", priceLkr: 12200, inStock: false, productUrl: "https://www.sense.lk/?s=redragon+k552" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "baseus-65w-gan-usbc-charger",
    name: "Baseus 65W GaN5 Pro 3-Port Fast Charger",
    brand: "Baseus",
    shortSpecs: "2× USB-C + 1× USB-A, 65W PD 3.0/PPS — powers laptop + phone from one compact brick",
    tags: ["charger", "gan", "65w", "usb-c", "travel"],
    isPopular: false,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 8900, inStock: true, productUrl: "https://www.sense.lk/?s=baseus+65w+gan" },
      { vendorSlug: "barclays", priceLkr: 9500, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=65w+gan+charger" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "deepcool-n180-cooling-pad",
    name: "DeepCool N180 Laptop Cooling Pad (15.6\")",
    brand: "DeepCool",
    shortSpecs: "180mm silent fan, metal mesh panel, ergonomic tilt stand, USB passthrough",
    tags: ["cooling-pad", "stand", "laptop"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 3650, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=deepcool+cooling+pad" },
      { vendorSlug: "nanotek", priceLkr: 3800, inStock: true, productUrl: "https://www.nanotek.lk/search?q=cooling+pad" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "logitech-c270-hd-webcam",
    name: "Logitech C270 HD 720p Webcam",
    brand: "Logitech",
    shortSpecs: "720p 30fps video, built-in noise-reducing mic, universal clip for viva & online lectures",
    tags: ["webcam", "lectures", "viva", "logitech"],
    isPopular: false,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 8200, inStock: true, productUrl: "https://www.sense.lk/?s=logitech+c270" },
      { vendorSlug: "barclays", priceLkr: 8500, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=logitech+c270" },
    ],
  },

  // Project Kits & Lab Gear
  {
    categorySlug: "project-kits-lab",
    slug: "4wd-smart-robot-car-chassis",
    name: "4WD Smart Robot Car Chassis Kit (4× BO Motors)",
    brand: "Generic",
    shortSpecs: "Double-layer acrylic chassis, 4× geared DC motors, 4× rubber wheels, 4×AA battery box",
    tags: ["robotics", "chassis", "4wd", "project-kit"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 2450, inStock: true, productUrl: "https://www.duino.lk/?s=4wd+robot+chassis" },
      { vendorSlug: "tronic-lk", priceLkr: 2600, inStock: true, productUrl: "https://tronic.lk/search?q=4wd+chassis" },
      { vendorSlug: "alphatronic-lk", priceLkr: 2750, inStock: true, productUrl: "https://alphatronic.lk/?s=robot+car+chassis" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "digital-multimeter-xl830l",
    name: "XL830L Digital Multimeter (Backlit + Continuity)",
    brand: "Generic",
    shortSpecs: "AC/DC voltage, DC current up to 10A, resistance, diode & continuity buzzer, protective holster",
    tags: ["multimeter", "lab", "testing", "electronics"],
    isPopular: true,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 2150, inStock: true, productUrl: "https://tronic.lk/search?q=multimeter+xl830l" },
      { vendorSlug: "duino-lk", priceLkr: 2250, inStock: true, productUrl: "https://www.duino.lk/?s=multimeter" },
      { vendorSlug: "lankatronics", priceLkr: 2350, inStock: true, productUrl: "https://www.lankatronics.com/?s=multimeter" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "soldering-iron-60w-adjustable-kit",
    name: "60W Adjustable Temperature Soldering Iron Kit",
    brand: "Generic",
    shortSpecs: "200°C–450°C dial control, 5 replaceable tips, desoldering pump, solder wire & stand",
    tags: ["soldering", "tools", "pcb", "lab"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 2650, inStock: true, productUrl: "https://www.duino.lk/?s=60w+soldering+iron" },
      { vendorSlug: "tronic-lk", priceLkr: 2800, inStock: true, productUrl: "https://tronic.lk/search?q=60w+soldering+iron" },
      { vendorSlug: "alphatronic-lk", priceLkr: 2950, inStock: true, productUrl: "https://alphatronic.lk/?s=soldering+iron" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "usb-logic-analyzer-8ch-24mhz",
    name: "8-Channel USB Logic Analyzer (24MHz, PulseView/Saleae)",
    brand: "Generic",
    shortSpecs: "Debug I2C, SPI, UART & PWM signals on PC with sigrok PulseView; 8 digital channels",
    tags: ["logic-analyzer", "debugging", "spi", "i2c", "uart"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 1950, inStock: true, productUrl: "https://tronic.lk/search?q=logic+analyzer" },
      { vendorSlug: "duino-lk", priceLkr: 2100, inStock: true, productUrl: "https://www.duino.lk/?s=logic+analyzer" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "casio-fx-991cw-calculator",
    name: "Casio fx-991CW ClassWiz Scientific Calculator",
    brand: "Casio",
    shortSpecs: "540+ functions, matrices, complex numbers, statistics, natural textbook display, solar+battery",
    tags: ["calculator", "casio", "engineering", "exam"],
    isPopular: true,
    offers: [
      { vendorSlug: "barclays", priceLkr: 11200, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=fx-991cw" },
      { vendorSlug: "sense-lk", priceLkr: 11500, inStock: true, productUrl: "https://www.sense.lk/?s=fx-991cw" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "rj45-crimping-lan-tester-kit",
    name: "RJ45 Network Crimping Tool + LAN Cable Tester Kit",
    brand: "Generic",
    shortSpecs: "Cat5e/Cat6 RJ45 & RJ11 crimper, wire stripper, and 8-LED continuity cable tester",
    tags: ["networking", "rj45", "crimper", "lan", "lab"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 2850, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=crimping+tool" },
      { vendorSlug: "tronic-lk", priceLkr: 2950, inStock: true, productUrl: "https://tronic.lk/search?q=rj45+crimping" },
    ],
  },

  // --- Batch 2: +10 Electronics & IoT Components ---
  {
    categorySlug: "electronics-iot",
    slug: "esp8266-nodemcu-v3",
    name: "NodeMCU ESP8266 V3 Wi-Fi Board (CH340)",
    brand: "Espressif / LoLin",
    shortSpecs: "80MHz 32-bit MCU, 4MB Flash, 2.4GHz Wi-Fi, 11 GPIO, CH340 USB-Serial",
    tags: ["esp8266", "nodemcu", "wifi", "iot", "microcontroller"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 920, inStock: true, productUrl: "https://www.duino.lk/?s=nodemcu+esp8266" },
      { vendorSlug: "tronic-lk", priceLkr: 980, inStock: true, productUrl: "https://tronic.lk/search?q=nodemcu" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1050, inStock: true, productUrl: "https://alphatronic.lk/?s=nodemcu" },
      { vendorSlug: "lankatronics", priceLkr: 1020, inStock: true, productUrl: "https://www.lankatronics.com/?s=nodemcu" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "raspberry-pi-pico-w",
    name: "Raspberry Pi Pico W (RP2040 + Wi-Fi)",
    brand: "Raspberry Pi",
    shortSpecs: "Dual-core Arm Cortex-M0+ 133MHz, 264KB SRAM, 2MB Flash, onboard 2.4GHz Wi-Fi + BLE",
    tags: ["raspberry-pi", "pico", "rp2040", "microcontroller", "wifi"],
    isPopular: true,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 2450, inStock: true, productUrl: "https://tronic.lk/search?q=raspberry+pi+pico+w" },
      { vendorSlug: "duino-lk", priceLkr: 2550, inStock: true, productUrl: "https://www.duino.lk/?s=pico+w" },
      { vendorSlug: "lankatronics", priceLkr: 2650, inStock: true, productUrl: "https://www.lankatronics.com/?s=pico+w" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "stm32f103c8t6-blue-pill",
    name: "STM32F103C8T6 ARM Cortex-M3 Minimum System Board",
    brand: "STMicroelectronics",
    shortSpecs: "72MHz 32-bit Cortex-M3, 64KB Flash, 20KB SRAM, CAN/USB/SPI/I2C/USART",
    tags: ["stm32", "arm", "microcontroller", "embedded"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 890, inStock: true, productUrl: "https://www.duino.lk/?s=stm32f103" },
      { vendorSlug: "tronic-lk", priceLkr: 950, inStock: true, productUrl: "https://tronic.lk/search?q=stm32f103" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1050, inStock: true, productUrl: "https://alphatronic.lk/?s=stm32" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "arduino-mega-2560-r3",
    name: "Arduino Mega 2560 R3 Compatible (CH340 + USB Cable)",
    brand: "Arduino Compatible",
    shortSpecs: "ATmega2560, 54 digital I/O (15 PWM), 16 analog inputs, 4 UARTs — ideal for 3D printers & robotics",
    tags: ["arduino", "mega", "microcontroller", "robotics"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 3650, inStock: true, productUrl: "https://www.duino.lk/?s=arduino+mega+2560" },
      { vendorSlug: "tronic-lk", priceLkr: 3850, inStock: true, productUrl: "https://tronic.lk/search?q=arduino+mega+2560" },
      { vendorSlug: "alphatronic-lk", priceLkr: 3990, inStock: true, productUrl: "https://alphatronic.lk/?s=arduino+mega" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "mpu6050-gyro-accelerometer",
    name: "MPU-6050 6-Axis Gyroscope & Accelerometer (GY-521)",
    brand: "InvenSense",
    shortSpecs: "3-axis MEMS gyro + 3-axis accelerometer, 16-bit ADC, I2C interface for drones & balancing bots",
    tags: ["sensor", "imu", "gyroscope", "accelerometer", "robotics"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 520, inStock: true, productUrl: "https://www.duino.lk/?s=mpu6050" },
      { vendorSlug: "tronic-lk", priceLkr: 560, inStock: true, productUrl: "https://tronic.lk/search?q=mpu6050" },
      { vendorSlug: "lankatronics", priceLkr: 590, inStock: true, productUrl: "https://www.lankatronics.com/?s=mpu6050" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "bmp280-barometric-pressure",
    name: "BMP280 Barometric Pressure & Altitude Sensor",
    brand: "Bosch",
    shortSpecs: "300–1100 hPa pressure (±1 hPa altitude accuracy), temperature, 3.3V I2C & SPI",
    tags: ["sensor", "pressure", "weather", "temperature", "iot"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 420, inStock: true, productUrl: "https://tronic.lk/search?q=bmp280" },
      { vendorSlug: "duino-lk", priceLkr: 450, inStock: true, productUrl: "https://www.duino.lk/?s=bmp280" },
      { vendorSlug: "alphatronic-lk", priceLkr: 490, inStock: true, productUrl: "https://alphatronic.lk/?s=bmp280" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "rc522-rfid-reader-kit",
    name: "MFRC-522 13.56MHz RFID Reader + Card & Keyfob",
    brand: "NXP / Module",
    shortSpecs: "SPI 3.3V contactless reader/writer module with S50 smart card and key tag for attendance projects",
    tags: ["sensor", "rfid", "nfc", "security", "iot"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 490, inStock: true, productUrl: "https://www.duino.lk/?s=rc522" },
      { vendorSlug: "tronic-lk", priceLkr: 540, inStock: true, productUrl: "https://tronic.lk/search?q=rc522" },
      { vendorSlug: "alphatronic-lk", priceLkr: 580, inStock: true, productUrl: "https://alphatronic.lk/?s=rc522" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "relay-module-4ch-5v",
    name: "5V 4-Channel Opto-Isolated Relay Module (10A)",
    brand: "Songle / Module",
    shortSpecs: "Switches up to 250V AC / 30V DC 10A per channel, active-low optocoupler isolation, status LEDs",
    tags: ["relay", "automation", "iot", "smart-home", "driver"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 690, inStock: true, productUrl: "https://www.duino.lk/?s=4+channel+relay" },
      { vendorSlug: "tronic-lk", priceLkr: 740, inStock: true, productUrl: "https://tronic.lk/search?q=4+channel+relay" },
      { vendorSlug: "lankatronics", priceLkr: 790, inStock: true, productUrl: "https://www.lankatronics.com/?s=4+channel+relay" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "lm2596-buck-converter",
    name: "LM2596 DC-DC Step-Down Buck Converter (3A)",
    brand: "TI / Module",
    shortSpecs: "4V–40V input to adjustable 1.25V–35V output, up to 3A, multi-turn precision potentiometer",
    tags: ["power", "buck-converter", "dc-dc", "robotics"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 320, inStock: true, productUrl: "https://tronic.lk/search?q=lm2596" },
      { vendorSlug: "duino-lk", priceLkr: 340, inStock: true, productUrl: "https://www.duino.lk/?s=lm2596" },
      { vendorSlug: "alphatronic-lk", priceLkr: 380, inStock: true, productUrl: "https://alphatronic.lk/?s=lm2596" },
    ],
  },
  {
    categorySlug: "electronics-iot",
    slug: "lcd-1602-i2c-blue",
    name: "16×2 Character LCD Display with I2C Backpack",
    brand: "Generic",
    shortSpecs: "16x2 white-on-blue HD44780 LCD pre-soldered with PCF8574 I2C adapter (uses only SDA & SCL)",
    tags: ["display", "lcd", "i2c", "arduino"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 680, inStock: true, productUrl: "https://www.duino.lk/?s=1602+i2c" },
      { vendorSlug: "tronic-lk", priceLkr: 720, inStock: true, productUrl: "https://tronic.lk/search?q=16x2+lcd+i2c" },
      { vendorSlug: "alphatronic-lk", priceLkr: 760, inStock: true, productUrl: "https://alphatronic.lk/?s=1602+i2c" },
    ],
  },

  // --- Batch 2: +10 Laptop & Desktop Accessories ---
  {
    categorySlug: "laptop-accessories",
    slug: "samsung-980-1tb-nvme",
    name: "Samsung 980 1TB PCIe 3.0 NVMe M.2 SSD",
    brand: "Samsung",
    shortSpecs: "1TB M.2 2280, up to 3,500 MB/s read, 3,000 MB/s write, HMB + Smart Thermal Guard",
    tags: ["ssd", "nvme", "storage", "samsung", "laptop-upgrade"],
    isPopular: true,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 27500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=samsung+980+1tb" },
      { vendorSlug: "barclays", priceLkr: 28200, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=samsung+980+1tb" },
      { vendorSlug: "redline", priceLkr: 28500, inStock: true, productUrl: "https://www.redlinetech.lk/?s=samsung+980+1tb" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "kingston-fury-16gb-ddr5-5600-sodimm",
    name: "Kingston FURY Impact 16GB DDR5-5600 Laptop RAM",
    brand: "Kingston",
    shortSpecs: "16GB DDR5 5600MT/s CL40 SO-DIMM, 1.1V Plug N Play + Intel XMP 3.0 for modern laptops",
    tags: ["ram", "ddr5", "sodimm", "laptop-upgrade"],
    isPopular: false,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 18500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=16gb+ddr5+5600+laptop" },
      { vendorSlug: "redline", priceLkr: 19000, inStock: true, productUrl: "https://www.redlinetech.lk/?s=16gb+ddr5+sodimm" },
      { vendorSlug: "barclays", priceLkr: 19400, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=16gb+ddr5+laptop" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "sandisk-ultra-flair-128gb-usb3",
    name: "SanDisk Ultra Flair 128GB USB 3.0 Flash Drive",
    brand: "SanDisk",
    shortSpecs: "Up to 150 MB/s read speed, durable metal casing, keyring loop for Linux ISOs & lab backups",
    tags: ["ssd", "usb", "flash-drive", "storage"],
    isPopular: false,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 3650, inStock: true, productUrl: "https://www.sense.lk/?s=sandisk+ultra+flair+128gb" },
      { vendorSlug: "barclays", priceLkr: 3800, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=sandisk+128gb" },
      { vendorSlug: "nanotek", priceLkr: 3900, inStock: true, productUrl: "https://www.nanotek.lk/search?q=sandisk+128gb" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "wd-elements-1tb-portable-hdd",
    name: "WD Elements 1TB USB 3.0 Portable External HDD",
    brand: "Western Digital",
    shortSpecs: "1TB pocket-sized external hard drive, USB 3.0 plug-and-play for project & dataset backups",
    tags: ["ssd", "hdd", "external", "storage"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 18900, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=wd+elements+1tb" },
      { vendorSlug: "nanotek", priceLkr: 19500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=wd+1tb+portable" },
      { vendorSlug: "sense-lk", priceLkr: 19800, inStock: true, productUrl: "https://www.sense.lk/?s=wd+elements+1tb" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "anker-powercore-20000mah-pd",
    name: "Anker PowerCore 20,000mAh 22.5W USB-C Power Bank",
    brand: "Anker",
    shortSpecs: "20,000mAh high-capacity cell, USB-C PD + PowerIQ fast charging for long campus & power-cut days",
    tags: ["charger", "power-bank", "usb-c", "gan"],
    isPopular: true,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 13900, inStock: true, productUrl: "https://www.sense.lk/?s=anker+20000" },
      { vendorSlug: "barclays", priceLkr: 14500, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=power+bank+20000" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "logitech-mk270r-wireless-combo",
    name: "Logitech MK270r Wireless Keyboard & Mouse Combo",
    brand: "Logitech",
    shortSpecs: "Full-size spill-resistant keyboard + compact wireless mouse on single Unifying 2.4GHz receiver",
    tags: ["keyboard", "mouse", "wireless", "logitech"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 8400, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=logitech+mk270" },
      { vendorSlug: "nanotek", priceLkr: 8600, inStock: true, productUrl: "https://www.nanotek.lk/search?q=logitech+mk270" },
      { vendorSlug: "sense-lk", priceLkr: 8900, inStock: true, productUrl: "https://www.sense.lk/?s=logitech+mk270" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "hyperx-cloud-stinger-2-headset",
    name: "HyperX Cloud Stinger 2 Core Headset (With Mic)",
    brand: "HyperX",
    shortSpecs: "Lightweight 40mm directional drivers, swivel-to-mute noise-cancelling boom mic, 3.5mm jack",
    tags: ["webcam", "headset", "audio", "lectures"],
    isPopular: false,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 12500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=hyperx+cloud+stinger+2" },
      { vendorSlug: "redline", priceLkr: 12900, inStock: true, productUrl: "https://www.redlinetech.lk/?s=hyperx+stinger" },
      { vendorSlug: "sense-lk", priceLkr: 13200, inStock: true, productUrl: "https://www.sense.lk/?s=hyperx+stinger" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "msi-pro-mp243x-24-ips-100hz",
    name: 'MSI PRO MP243X 23.8" FHD 100Hz IPS Monitor',
    brand: "MSI",
    shortSpecs: '23.8" 1920×1080 IPS panel, 100Hz eye-care anti-flicker, HDMI + DisplayPort, VESA mountable',
    tags: ["cooling-pad", "monitor", "ips", "coding", "display"],
    isPopular: true,
    offers: [
      { vendorSlug: "nanotek", priceLkr: 34500, inStock: true, productUrl: "https://www.nanotek.lk/search?q=msi+pro+mp243" },
      { vendorSlug: "redline", priceLkr: 35000, inStock: true, productUrl: "https://www.redlinetech.lk/?s=msi+mp243" },
      { vendorSlug: "barclays", priceLkr: 35900, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=msi+24+monitor" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "tp-link-archer-t3u-ac1300-usb",
    name: "TP-Link Archer T3U AC1300 Dual-Band USB Wi-Fi Adapter",
    brand: "TP-Link",
    shortSpecs: "867Mbps (5GHz) + 400Mbps (2.4GHz) MU-MIMO mini USB 3.0 dongle for desktops & Linux labs",
    tags: ["usb-c", "wifi", "adapter", "tp-link"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 5400, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=archer+t3u" },
      { vendorSlug: "nanotek", priceLkr: 5600, inStock: true, productUrl: "https://www.nanotek.lk/search?q=archer+t3u" },
      { vendorSlug: "sense-lk", priceLkr: 5800, inStock: true, productUrl: "https://www.sense.lk/?s=archer+t3u" },
    ],
  },
  {
    categorySlug: "laptop-accessories",
    slug: "ugreen-cat6-ethernet-cable-5m",
    name: "UGREEN Cat6 Gigabit Ethernet Patch Cable (5m)",
    brand: "UGREEN",
    shortSpecs: "1000Mbps 250MHz RJ45 LAN patch cord with gold-plated contacts for hostel rooms & routers",
    tags: ["usb-c", "hub", "ethernet", "cable"],
    isPopular: false,
    offers: [
      { vendorSlug: "sense-lk", priceLkr: 1450, inStock: true, productUrl: "https://www.sense.lk/?s=ugreen+cat6+5m" },
      { vendorSlug: "barclays", priceLkr: 1600, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=cat6+5m" },
    ],
  },

  // --- Batch 2: +10 Project Kits & Lab Gear ---
  {
    categorySlug: "project-kits-lab",
    slug: "arduino-37-in-1-sensor-kit",
    name: "37-in-1 Sensor Modules Kit for Arduino & ESP32",
    brand: "Generic",
    shortSpecs: "Storage box with 37 sensors: IR, flame, relay, joystick, temp, hall, buzzer, laser, touch & more",
    tags: ["robotics", "sensor-kit", "arduino", "project-kit"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 4650, inStock: true, productUrl: "https://www.duino.lk/?s=37+in+1+sensor" },
      { vendorSlug: "tronic-lk", priceLkr: 4900, inStock: true, productUrl: "https://tronic.lk/search?q=37+in+1+sensor" },
      { vendorSlug: "alphatronic-lk", priceLkr: 5200, inStock: true, productUrl: "https://alphatronic.lk/?s=37+in+1" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "arduino-uno-starter-kit-rfid",
    name: "Ultimate Arduino Uno R3 Starter Learning Kit (30+ Parts)",
    brand: "Generic",
    shortSpecs: "Uno R3, breadboard, 1602 LCD, RFID kit, stepper + servo, ultrasonic, keypad, LEDs, resistors & case",
    tags: ["robotics", "starter-kit", "arduino", "4wd"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 7900, inStock: true, productUrl: "https://www.duino.lk/?s=arduino+starter+kit" },
      { vendorSlug: "tronic-lk", priceLkr: 8400, inStock: true, productUrl: "https://tronic.lk/search?q=arduino+starter+kit" },
      { vendorSlug: "lankatronics", priceLkr: 8650, inStock: true, productUrl: "https://www.lankatronics.com/?s=starter+kit" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "dc-bench-power-supply-30v-5a",
    name: "30V 5A Variable Digital DC Bench Power Supply",
    brand: "Lab Grade",
    shortSpecs: "0–30V / 0–5A regulated CV/CC output, 4-digit LED voltage & current readout, short-circuit protection",
    tags: ["testing", "multimeter", "power-supply", "lab"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 19500, inStock: true, productUrl: "https://tronic.lk/search?q=30v+5a+power+supply" },
      { vendorSlug: "lankatronics", priceLkr: 20500, inStock: true, productUrl: "https://www.lankatronics.com/?s=30v+5a" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "18650-li-ion-cell-bms-2s-pack",
    name: "2× 18650 Li-Ion Cells + 2S 10A BMS + Holder Pack",
    brand: "Generic",
    shortSpecs: "Rechargeable 7.4V battery pack bundle (two 18650 cells, 2-slot case & 2S overcharge BMS) for robots",
    tags: ["robotics", "battery", "18650", "bms", "chassis"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 1650, inStock: true, productUrl: "https://www.duino.lk/?s=18650" },
      { vendorSlug: "tronic-lk", priceLkr: 1780, inStock: true, productUrl: "https://tronic.lk/search?q=18650" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1850, inStock: true, productUrl: "https://alphatronic.lk/?s=18650" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "raspberry-pi-camera-module-v2",
    name: "Raspberry Pi Camera Module V2 (8MP IMX219)",
    brand: "Raspberry Pi",
    shortSpecs: "Sony IMX219 8MP sensor, 1080p30 / 720p60 video via CSI ribbon cable for OpenCV & computer vision",
    tags: ["robotics", "camera", "opencv", "raspberry-pi"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 5900, inStock: true, productUrl: "https://tronic.lk/search?q=raspberry+pi+camera" },
      { vendorSlug: "duino-lk", priceLkr: 6200, inStock: true, productUrl: "https://www.duino.lk/?s=pi+camera" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "esp32-cam-ov2640-mb-programmer",
    name: "ESP32-CAM Wi-Fi + OV2640 2MP Camera + MB USB Shield",
    brand: "AI-Thinker",
    shortSpecs: "ESP32-S Wi-Fi/BT SoC, 2MP OV2640 camera, microSD slot, and plug-in CH340G micro-USB programmer base",
    tags: ["robotics", "esp32", "camera", "iot"],
    isPopular: true,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 2450, inStock: true, productUrl: "https://www.duino.lk/?s=esp32-cam" },
      { vendorSlug: "tronic-lk", priceLkr: 2600, inStock: true, productUrl: "https://tronic.lk/search?q=esp32+cam" },
      { vendorSlug: "alphatronic-lk", priceLkr: 2750, inStock: true, productUrl: "https://alphatronic.lk/?s=esp32-cam" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "precision-screwdriver-set-115-in-1",
    name: "115-in-1 Magnetic Laptop & Electronics Screwdriver Kit",
    brand: "Generic",
    shortSpecs: "Chrome-vanadium Torx, Phillips, Pentalobe & Hex bits, spudgers, tweezers & flex shaft for laptop upgrades",
    tags: ["soldering", "pcb", "tools", "repair"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 2350, inStock: true, productUrl: "https://www.duino.lk/?s=115+in+1+screwdriver" },
      { vendorSlug: "sense-lk", priceLkr: 2600, inStock: true, productUrl: "https://www.sense.lk/?s=screwdriver+set" },
      { vendorSlug: "tronic-lk", priceLkr: 2550, inStock: true, productUrl: "https://tronic.lk/search?q=screwdriver+set" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "hot-glue-gun-60w-sticks-pack",
    name: "60W Heavy-Duty Hot Melt Glue Gun + 10 Glue Sticks",
    brand: "Generic",
    shortSpecs: "Fast PTC heater for 11mm glue sticks, on/off switch, metal stand — essential for hardware enclosures",
    tags: ["soldering", "pcb", "enclosure", "tools"],
    isPopular: false,
    offers: [
      { vendorSlug: "tronic-lk", priceLkr: 1350, inStock: true, productUrl: "https://tronic.lk/search?q=glue+gun+60w" },
      { vendorSlug: "duino-lk", priceLkr: 1450, inStock: true, productUrl: "https://www.duino.lk/?s=glue+gun" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "tp-link-tl-sg105-5port-gigabit-switch",
    name: "TP-Link TL-SG105 5-Port Metal Gigabit Network Switch",
    brand: "TP-Link",
    shortSpecs: "5× 10/100/1000Mbps auto-negotiation RJ45 ports, fanless steel case, IGMP snooping & QoS for networking labs",
    tags: ["networking", "rj45", "switch", "tp-link"],
    isPopular: false,
    offers: [
      { vendorSlug: "barclays", priceLkr: 5900, inStock: true, productUrl: "https://www.barclays.lk/search.asp?keyword=tl-sg105" },
      { vendorSlug: "nanotek", priceLkr: 6200, inStock: true, productUrl: "https://www.nanotek.lk/search?q=tl-sg105" },
    ],
  },
  {
    categorySlug: "project-kits-lab",
    slug: "digital-vernier-caliper-150mm",
    name: "150mm (6\") LCD Digital Vernier Caliper",
    brand: "Generic",
    shortSpecs: "0–150mm range, 0.1mm resolution, mm/inch toggle, internal/external/depth jaws for CAD & 3D printing",
    tags: ["testing", "logic-analyzer", "cad", "3d-printing"],
    isPopular: false,
    offers: [
      { vendorSlug: "duino-lk", priceLkr: 1650, inStock: true, productUrl: "https://www.duino.lk/?s=digital+vernier+caliper" },
      { vendorSlug: "tronic-lk", priceLkr: 1790, inStock: true, productUrl: "https://tronic.lk/search?q=digital+caliper" },
      { vendorSlug: "alphatronic-lk", priceLkr: 1890, inStock: true, productUrl: "https://alphatronic.lk/?s=vernier+caliper" },
    ],
  },
];

export async function seedMarketplaceCatalog() {
  const url = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error("Missing DATABASE_URL or DATABASE_URL_UNPOOLED in environment.");
  }

  const db = drizzle(neon(url));

  // 1. Upsert categories
  for (const cat of MARKETPLACE_CATEGORIES) {
    await db
      .insert(marketplaceCategories)
      .values({
        slug: cat.slug,
        name: cat.name,
        shortName: cat.shortName,
        description: cat.description,
        kind: cat.kind,
        sortOrder: cat.sortOrder,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: marketplaceCategories.slug,
        set: {
          name: sql`excluded.name`,
          shortName: sql`excluded.short_name`,
          description: sql`excluded.description`,
          kind: sql`excluded.kind`,
          sortOrder: sql`excluded.sort_order`,
        },
      });
  }

  // 2. Upsert vendors
  for (const vendor of MARKETPLACE_VENDORS) {
    await db
      .insert(catalogVendors)
      .values({
        slug: vendor.slug,
        name: vendor.name,
        websiteUrl: vendor.websiteUrl,
        city: vendor.city,
        specialty: vendor.specialty,
        parserType: vendor.parserType,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: catalogVendors.slug,
        set: {
          name: sql`excluded.name`,
          websiteUrl: sql`excluded.website_url`,
          city: sql`excluded.city`,
          specialty: sql`excluded.specialty`,
          parserType: sql`excluded.parser_type`,
        },
      });
  }

  const categoryRows = await db.select().from(marketplaceCategories);
  const vendorRows = await db.select().from(catalogVendors);
  const catBySlug = new Map(categoryRows.map((c) => [c.slug, c.id]));
  const vendorBySlug = new Map(vendorRows.map((v) => [v.slug, v.id]));

  let productCount = 0;
  let offerCount = 0;

  // 3. Upsert products and offers
  for (const item of MARKETPLACE_PRODUCTS) {
    const categoryId = catBySlug.get(item.categorySlug);
    if (!categoryId) continue;

    const resolvedImageUrl = item.imageUrl ?? PRODUCT_IMAGE_URLS[item.slug] ?? null;

    const [product] = await db
      .insert(catalogProducts)
      .values({
        categoryId,
        slug: item.slug,
        name: item.name,
        brand: item.brand,
        imageUrl: resolvedImageUrl,
        shortSpecs: item.shortSpecs,
        tags: item.tags,
        isPopular: item.isPopular,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: catalogProducts.slug,
        set: {
          categoryId: sql`excluded.category_id`,
          name: sql`excluded.name`,
          brand: sql`excluded.brand`,
          imageUrl: sql`coalesce(${catalogProducts.imageUrl}, excluded.image_url)`,
          shortSpecs: sql`excluded.short_specs`,
          tags: sql`excluded.tags`,
          isPopular: sql`excluded.is_popular`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: catalogProducts.id });

    if (!product) continue;
    productCount += 1;

    for (const offer of item.offers) {
      const vendorId = vendorBySlug.get(offer.vendorSlug);
      if (!vendorId) continue;

      await db
        .insert(catalogOffers)
        .values({
          productId: product.id,
          vendorId,
          productUrl: offer.productUrl,
          priceLkr: offer.priceLkr,
          inStock: offer.inStock,
          fetchStatus: "manual",
        })
        .onConflictDoUpdate({
          target: [catalogOffers.productId, catalogOffers.vendorId],
          set: {
            productUrl: sql`excluded.product_url`,
            priceLkr: sql`excluded.price_lkr`,
            inStock: sql`excluded.in_stock`,
            updatedAt: sql`now()`,
          },
        });
      offerCount += 1;
    }
  }

  console.log(
    `Seeded marketplace: ${MARKETPLACE_CATEGORIES.length} categories, ${MARKETPLACE_VENDORS.length} vendors, ${productCount} products, ${offerCount} store offers.`
  );
}

// Allow running directly: `npx tsx src/db/seed-marketplace.ts`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("seed-marketplace.ts");

if (isDirectRun) {
  seedMarketplaceCatalog().catch((err) => {
    console.error("Marketplace seed failed:", err);
    process.exit(1);
  });
}
