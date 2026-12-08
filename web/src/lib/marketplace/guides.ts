export type ProductCompatibilityNote = {
  summary: string;
  keyChecks: string[];
  recommendedPairings: Array<{
    slug: string;
    label: string;
    reason: string;
  }>;
  guideAnchor: string;
  guideTitle: string;
};

/**
 * Practical compatibility notes and contextual internal links for pilot products.
 * Claims stay aligned to standard manufacturer specs (Espressif, Microchip ATmega328P,
 * JEDEC DDR4/M.2 NVMe, USB-C PD) and link directly to relevant UniMe catalog items.
 */
export const PRODUCT_COMPATIBILITY_NOTES: Record<string, ProductCompatibilityNote> = {
  "esp32-devkit-v1-30pin": {
    summary:
      "The 30-pin ESP32 DevKit V1 uses 3.3V logic on every GPIO and integrates 2.4GHz Wi-Fi and Bluetooth on an ESP-WROOM-32 module. Confirm whether the listing ships with a CP2102 or CH340 USB-UART bridge and Micro-USB vs USB-C before ordering a matching cable and driver.",
    keyChecks: [
      "Logic level: 3.3V I/O only — use a voltage divider or logic-level shifter for 5V echo pins such as HC-SR04.",
      "Breadboard spacing: Standard 30-pin boards are wide; on an 830-point breadboard, leave one exposed row on one side or span two breadboards.",
      "USB driver & cable: Confirm data-capable Micro-USB or USB-C cable; charge-only cables will not enumerate a COM port.",
      "ADC2 caveat: Avoid ADC2 pins for analog sensors while Wi-Fi is active; use ADC1 pins (GPIO32–39).",
    ],
    recommendedPairings: [
      {
        slug: "oled-096-i2c-ssd1306",
        label: '0.96" OLED I2C Display (SSD1306)',
        reason: "3.3V native I2C display on GPIO21 (SDA) / GPIO22 (SCL)",
      },
      {
        slug: "dht22-am2302-temp-humidity",
        label: "DHT22 Temp & Humidity Sensor",
        reason: "Works directly at 3.3V for campus weather and agri-IoT demos",
      },
      {
        slug: "breadboard-830-jumper-bundle",
        label: "MB-102 830-Point Breadboard + Jumpers",
        reason: "Prototyping base for wiring sensors without soldering",
      },
      {
        slug: "arduino-37-in-1-sensor-kit",
        label: "37-in-1 Sensor Modules Kit",
        reason: "Multi-sensor lab pack compatible with 3.3V/5V boards",
      },
    ],
    guideAnchor: "esp32-devkit-v1-guide",
    guideTitle: "ESP32 DevKit V1 30-Pin Compatibility Guide",
  },
  "arduino-uno-r3-ch340": {
    summary:
      "The CH340G Arduino Uno R3-compatible board uses the same ATmega328P 5V microcontroller and shield footprint as the official Uno R3, replacing the ATmega16U2 USB bridge with a lower-cost WCH CH340G chip.",
    keyChecks: [
      "Driver requirement: Windows and macOS users typically install the WCH CH340 USB-to-serial driver once before the COM port appears in Arduino IDE.",
      "5V native I/O: Connects directly to 5V modules like HC-SR04, 16x2 I2C LCDs, SG90 servos, and L298N motor drivers.",
      "Powering motors: Never power DC motors or multiple servos directly from the Uno 5V pin; use an external battery pack with a shared ground.",
      "Package variant: CH340G boards usually use an SMD ATmega328P chip (non-removable), unlike DIP-socket Uno boards.",
    ],
    recommendedPairings: [
      {
        slug: "hc-sr04-ultrasonic-sensor",
        label: "HC-SR04 Ultrasonic Distance Sensor",
        reason: "5V obstacle sensing for first-year robotics labs",
      },
      {
        slug: "l298n-dual-motor-driver",
        label: "L298N Dual H-Bridge Motor Driver",
        reason: "Drives 2–4 DC gear motors from a separate battery supply",
      },
      {
        slug: "4wd-smart-robot-car-chassis",
        label: "4WD Smart Robot Car Chassis Kit",
        reason: "Standard base for line-following and obstacle-avoidance bots",
      },
      {
        slug: "arduino-uno-starter-kit-rfid",
        label: "Arduino Uno R3 RFID Starter Kit",
        reason: "All-in-one bundle if you still need LCD, RFID, and resistors",
      },
    ],
    guideAnchor: "arduino-uno-r3-guide",
    guideTitle: "Arduino Uno R3 CH340G Buyer & Lab Guide",
  },
  "arduino-uno-starter-kit-rfid": {
    summary:
      "A full semester starter kit bundles an Uno R3-compatible board, breadboard, 1602 LCD, RC522 RFID module, stepper/servo motors, and passive components in one storage box—typically cheaper than sourcing each module individually.",
    keyChecks: [
      "RC522 power pin: The included MFRC-522 RFID reader requires 3.3V VCC (connecting it to 5V can damage the reader).",
      "Driver check: Confirm whether the bundled Uno R3 uses a CH340G chip so you install the USB driver before lab deadlines.",
      "Compare against standalone parts: If you already own an Uno board and breadboard, check standalone sensor prices first.",
    ],
    recommendedPairings: [
      {
        slug: "arduino-uno-r3-ch340",
        label: "Arduino Uno R3 Compatible (CH340G)",
        reason: "Compare standalone board pricing against the full kit",
      },
      {
        slug: "digital-multimeter-xl830l",
        label: "XL830L Digital Multimeter",
        reason: "Check rail voltages and continuity while wiring breadboards",
      },
      {
        slug: "rc522-rfid-reader-kit",
        label: "MFRC-522 RFID Reader Kit",
        reason: "Standalone replacement reader and extra 13.56MHz tags",
      },
    ],
    guideAnchor: "arduino-uno-r3-guide",
    guideTitle: "Arduino Uno R3 CH340G Buyer & Lab Guide",
  },
  "kingston-nv2-500gb-nvme": {
    summary:
      "The Kingston NV2 500GB is a single-sided M.2 2280 PCIe 4.0 x4 NVMe SSD that is backward-compatible with PCIe 3.0 M.2 NVMe laptop slots—making it a common OS and IDE upgrade for Sri Lankan CS and engineering students.",
    keyChecks: [
      "Slot protocol check: Verify your laptop M.2 slot supports NVMe (PCIe), not SATA-only M.2 (M-key vs B+M-key).",
      "Physical length: Standard 2280 (22mm × 80mm); confirm clearance and whether your motherboard includes an M.2 mounting screw.",
      "PCIe 3.0 compatibility: Works in PCIe 3.0 laptops at PCIe 3.0 speeds (~3,000–3,500 MB/s max).",
      "Pair with RAM for IDEs: Upgrading from 8GB to 16GB RAM alongside an NVMe SSD gives the biggest boost for Docker and Android Studio.",
    ],
    recommendedPairings: [
      {
        slug: "crucial-16gb-ddr4-3200-sodimm",
        label: "Crucial 16GB DDR4-3200 Laptop RAM",
        reason: "Common companion upgrade for VMs, Docker, and IntelliJ/Android Studio",
      },
      {
        slug: "samsung-980-1tb-nvme",
        label: "Samsung 980 1TB PCIe 3.0 NVMe SSD",
        reason: "1TB alternative if you dual-boot Linux and store large ML datasets",
      },
      {
        slug: "precision-screwdriver-set-115-in-1",
        label: "115-in-1 Precision Screwdriver Kit",
        reason: "Includes PH0/PH00 and Torx bits plus plastic spudgers for laptop backs",
      },
    ],
    guideAnchor: "student-laptop-upgrade-guide",
    guideTitle: "Student Laptop SSD & RAM Upgrade Guide",
  },
  "crucial-16gb-ddr4-3200-sodimm": {
    summary:
      "A 16GB DDR4-3200 260-pin SO-DIMM module upgrades older and mid-range student laptops for Docker containers, virtual machines, Android Studio, and browser-heavy coursework.",
    keyChecks: [
      "DDR4 vs DDR5: Check Task Manager (Performance → Memory) or your laptop manual—DDR4 SO-DIMMs do not fit DDR5 slots.",
      "Free slot vs soldered RAM: Confirm whether your laptop has an open SO-DIMM slot or fully soldered LPDDR memory before purchasing.",
      "Speed downclocking: A DDR4-3200 stick runs safely at 2666MHz or 2400MHz on older Intel 8th–10th gen and Ryzen 3000 laptops.",
    ],
    recommendedPairings: [
      {
        slug: "kingston-nv2-500gb-nvme",
        label: "Kingston NV2 500GB NVMe SSD",
        reason: "Eliminates disk bottlenecks when booting Windows/Linux and building projects",
      },
      {
        slug: "kingston-fury-16gb-ddr5-5600-sodimm",
        label: "Kingston FURY 16GB DDR5-5600 RAM",
        reason: "Use DDR5 SO-DIMM instead on newer Intel 12th–14th gen / Ryzen 7000+ DDR5 laptops",
      },
      {
        slug: "precision-screwdriver-set-115-in-1",
        label: "115-in-1 Precision Screwdriver Kit",
        reason: "Open laptop bottom panels safely without stripping screws",
      },
    ],
    guideAnchor: "student-laptop-upgrade-guide",
    guideTitle: "Student Laptop SSD & RAM Upgrade Guide",
  },
  "anker-powercore-20000mah-pd": {
    summary:
      "A 20,000mAh USB-C power bank keeps phones, tablets, and low-draw microcontroller rigs running across long campus days and hostel power cuts.",
    keyChecks: [
      "Wattage limit: 22.5W output charges phones and tablets fast, but most USB-C laptops need 45W–65W PD to charge while in use.",
      "Cable rating: Pair with a quality USB-C to USB-C cable for Power Delivery fast charging.",
      "Wall recharge speed: A 20,000mAh pack recharges much faster using a 20W–65W GaN USB-C charger than an old 5W phone brick.",
    ],
    recommendedPairings: [
      {
        slug: "baseus-65w-gan-usbc-charger",
        label: "Baseus 65W GaN5 Pro 3-Port Charger",
        reason: "Fast wall charger for both your laptop and power bank",
      },
      {
        slug: "ugreen-6-in-1-usbc-hub",
        label: "UGREEN 6-in-1 USB-C Hub (100W PD)",
        reason: "Add HDMI, USB-A, and SD reader for presentations and lab transfers",
      },
    ],
    guideAnchor: "student-laptop-upgrade-guide",
    guideTitle: "Student Laptop SSD & RAM Upgrade Guide",
  },
};

export type BuyingGuide = {
  id: string;
  title: string;
  categorySlug: string;
  categoryLabel: string;
  summary: string;
  checklist: string[];
  featuredSlugs: string[];
};

export const BUYING_GUIDES: BuyingGuide[] = [
  {
    id: "esp32-devkit-v1-guide",
    title: "ESP32 DevKit V1 (30-Pin) Compatibility & Buying Guide",
    categorySlug: "electronics-iot",
    categoryLabel: "Electronics & IoT Components",
    summary:
      "Choose the right 30-pin ESP32 board variant (CP2102 vs CH340, Micro-USB vs USB-C) and pair it safely with 3.3V sensors and displays for Sri Lankan university IoT projects.",
    checklist: [
      "Verify pin count (30-pin vs 38-pin) if you are using a pre-made expansion shield or breakout board.",
      "All ESP32 GPIOs are strictly 3.3V tolerant — never feed a raw 5V sensor output directly into an ESP32 pin.",
      "Prefer ADC1 pins (GPIO32–GPIO39) for analog readings when Wi-Fi is enabled, because ADC2 shares hardware with the Wi-Fi radio.",
      "Confirm whether the retailer listing specifies CP2102 or CH340 USB-to-serial driver compatibility before lab demos.",
    ],
    featuredSlugs: [
      "esp32-devkit-v1-30pin",
      "oled-096-i2c-ssd1306",
      "dht22-am2302-temp-humidity",
      "breadboard-830-jumper-bundle",
      "esp32-cam-ov2640-mb-programmer",
    ],
  },
  {
    id: "arduino-uno-r3-guide",
    title: "Arduino Uno R3 (CH340G) Lab & Robotics Starter Guide",
    categorySlug: "electronics-iot",
    categoryLabel: "Electronics & IoT Components",
    summary:
      "What to check when buying an Arduino Uno R3-compatible CH340G board in Sri Lanka, how it differs from official DIP boards, and which sensors and motor drivers pair cleanly.",
    checklist: [
      "CH340G compatible boards run the exact same Arduino IDE sketches as official Uno R3 boards after installing the WCH CH340 driver.",
      "Confirm a USB-B cable is included in the listing before ordering—some budget listings sell the board bare.",
      "Use an external battery pack with an L298N driver for 4WD chassis motors; drawing motor current from the Uno 5V rail causes brownout resets.",
      "For first-semester labs with no parts yet, compare the full RFID starter kit total against buying a standalone board plus individual modules.",
    ],
    featuredSlugs: [
      "arduino-uno-r3-ch340",
      "arduino-uno-starter-kit-rfid",
      "hc-sr04-ultrasonic-sensor",
      "l298n-dual-motor-driver",
      "4wd-smart-robot-car-chassis",
      "arduino-37-in-1-sensor-kit",
    ],
  },
  {
    id: "student-laptop-upgrade-guide",
    title: "Student Laptop Upgrade Guide: NVMe SSD, SO-DIMM RAM & Tools",
    categorySlug: "laptop-accessories",
    categoryLabel: "Laptop & Desktop Accessories",
    summary:
      "How to verify M.2 NVMe slot compatibility and DDR4 vs DDR5 SO-DIMM support before ordering laptop upgrade parts from Sri Lankan computer stores.",
    checklist: [
      "Check Windows Task Manager (Performance → Memory) to confirm memory generation (DDR4 vs DDR5), current speed, and used slots (e.g., 1 of 2).",
      "Check your laptop service manual for M.2 2280 NVMe (PCIe) support vs SATA-only M.2 slots before buying an NVMe SSD.",
      "PCIe 4.0 drives like the Kingston NV2 work in PCIe 3.0 laptops at PCIe 3.0 bandwidth; prioritize capacity (500GB vs 1TB) if dual-booting Ubuntu and Windows.",
      "Keep a PH0/PH00 precision driver and plastic spudger on hand, and disconnect the internal battery header before touching RAM or SSD slots.",
    ],
    featuredSlugs: [
      "kingston-nv2-500gb-nvme",
      "crucial-16gb-ddr4-3200-sodimm",
      "samsung-980-1tb-nvme",
      "kingston-fury-16gb-ddr5-5600-sodimm",
      "precision-screwdriver-set-115-in-1",
      "anker-powercore-20000mah-pd",
    ],
  },
];
