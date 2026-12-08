export type ProductCompatibilityNote = {
  summary: string;
  keyChecks: string[];
  recommendedPairings: Array<{
    slug: string;
    label: string;
    reason: string;
  }>;
  guideSlug: string;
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
    guideSlug: "esp32-devkit-v1",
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
    guideSlug: "arduino-uno-r3-ch340",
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
    guideSlug: "arduino-uno-r3-ch340",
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
    guideSlug: "student-laptop-upgrade",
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
    guideSlug: "student-laptop-upgrade",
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
    guideSlug: "student-laptop-upgrade",
    guideTitle: "Student Laptop SSD & RAM Upgrade Guide",
  },
};

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type BuyingGuide = {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  categorySlug: string;
  categoryLabel: string;
  author: string;
  datePublished: string;
  dateModified: string;
  readMinutes: number;
  summary: string;
  checklist: string[];
  sections: GuideSection[];
  featuredSlugs: string[];
};

export const BUYING_GUIDES: BuyingGuide[] = [
  {
    slug: "esp32-devkit-v1",
    title: "ESP32 DevKit V1 (30-Pin) Compatibility & Buying Guide in Sri Lanka",
    metaTitle: "ESP32 DevKit V1 30-Pin Guide Sri Lanka | UniMe",
    metaDescription:
      "Compare 30-pin vs 38-pin ESP32 boards, CP2102 vs CH340 USB chips, 3.3V sensor wiring, and Sri Lankan store buying checks for university IoT projects.",
    categorySlug: "electronics-iot",
    categoryLabel: "Electronics & IoT Components",
    author: "UniMe Engineering Team",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    readMinutes: 5,
    summary:
      "How to pick the right 30-pin ESP32 development board across Sri Lankan electronics shops, avoid 3.3V wiring mistakes, and pair sensors safely for semester IoT projects.",
    checklist: [
      "Verify pin count (30-pin vs 38-pin) if you are using a pre-made expansion shield or breakout board.",
      "All ESP32 GPIOs are strictly 3.3V tolerant — never feed a raw 5V sensor output directly into an ESP32 pin.",
      "Prefer ADC1 pins (GPIO32–GPIO39) for analog readings when Wi-Fi is enabled, because ADC2 shares hardware with the Wi-Fi radio.",
      "Confirm whether the retailer listing specifies CP2102 or CH340 USB-to-serial driver compatibility before lab demos.",
    ],
    sections: [
      {
        heading: "1. Choosing between 30-pin vs. 38-pin and CP2102 vs. CH340 variants",
        paragraphs: [
          "Sri Lankan electronics stores commonly list several ESP-WROOM-32 development boards under similar titles. The two most important hardware differences are pin count (30-pin vs. 38-pin) and the USB-to-UART bridge chip (Silicon Labs CP2102 vs. WCH CH340).",
          "Both 30-pin and 38-pin boards run the exact same dual-core 240MHz ESP-WROOM-32 module, Wi-Fi 802.11 b/g/n radio, and Bluetooth stack. However, 30-pin boards are easier to seat cleanly on a standard 830-point breadboard, while 38-pin boards expose a few extra pins that are mainly useful if you buy a matching 38-pin screw-terminal expansion shield.",
        ],
        bullets: [
          "CP2102 bridge (Micro-USB or USB-C): Plug-and-play on most Linux setups and widely documented in university lab sheets.",
          "CH340 bridge (often USB-C): Usually slightly cheaper in LKR and reliable once you install the WCH CH340 driver on Windows or macOS.",
          "Cable trap: Always test with a known data-sync USB cable; many cheap phone charging cables omit D+/D- data wires and will power the red LED without showing a COM port.",
        ],
      },
      {
        heading: "2. 3.3V GPIO safety & wiring common campus sensors",
        paragraphs: [
          "Unlike the 5V Arduino Uno, every ESP32 GPIO pin operates at 3.3V logic. Connecting a 5V output signal directly to an ESP32 input pin can degrade or permanently damage the GPIO bank over a semester.",
          "Before wiring modules from a 37-in-1 sensor pack or robotics kit, check both the sensor's VCC supply voltage and its output signal voltage.",
        ],
        bullets: [
          '0.96" OLED I2C (SSD1306): Native 3.3V friendly. Wire SDA to GPIO21 and SCL to GPIO22.',
          "DHT22 / AM2302 & BMP280: Run cleanly on the ESP32 3V3 pin without level shifting.",
          "HC-SR04 Ultrasonic Sensor: Standard 5V HC-SR04 modules output a 5V ECHO pulse. Use a simple two-resistor voltage divider (1kΩ + 2kΩ) on ECHO, or buy the 3.3V-compatible HC-SR04P variant.",
          "5V Relay Modules: Power the relay coil from VIN (5V USB) or an external 5V supply, never the 3V3 rail, and check whether the optocoupler triggers reliably at 3.3V.",
        ],
      },
      {
        heading: "3. Strapping pins, ADC2 Wi-Fi conflicts, and upload troubleshooting",
        paragraphs: [
          "Two issues account for most late-night lab debugging sessions on ESP32 projects in Sri Lankan campuses: boot-strapping pins and ADC2 conflicts.",
          "If your code compiles in Arduino IDE or PlatformIO but stalls at 'Connecting........_____', hold the BOOT button while upload starts and release once writing begins. Also avoid wiring heavy external pull-ups or sensors to GPIO0, GPIO2, GPIO12, or GPIO15 during boot.",
        ],
        bullets: [
          "Analog sensors + Wi-Fi: Always wire soil moisture, LDR, or potentiometer inputs to ADC1 (GPIO32, 33, 34, 35, 36, 39). GPIO34–39 are input-only and cannot use internal pull-ups.",
          "Brownout resets: USB hubs or thin cables can drop voltage during Wi-Fi transmit spikes. Plug directly into your laptop port or add a 100µF–470µF capacitor across VIN and GND.",
          "Comparing Sri Lankan store listings: Check whether the retailer quote specifies Micro-USB vs. USB-C and CP2102 vs. CH340 before comparing LKR prices.",
        ],
      },
    ],
    featuredSlugs: [
      "esp32-devkit-v1-30pin",
      "oled-096-i2c-ssd1306",
      "dht22-am2302-temp-humidity",
      "breadboard-830-jumper-bundle",
      "esp32-cam-ov2640-mb-programmer",
      "arduino-37-in-1-sensor-kit",
    ],
  },
  {
    slug: "arduino-uno-r3-ch340",
    title: "Arduino Uno R3 (CH340G) Lab & Robotics Starter Guide for Sri Lanka",
    metaTitle: "Arduino Uno R3 CH340G Guide Sri Lanka | UniMe",
    metaDescription:
      "Understand CH340G vs official Arduino Uno R3 boards, WCH driver setup, 5V motor power safety, and starter kit value across Sri Lankan electronics stores.",
    categorySlug: "electronics-iot",
    categoryLabel: "Electronics & IoT Components",
    author: "UniMe Engineering Team",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    readMinutes: 5,
    summary:
      "What to check when buying an Arduino Uno R3-compatible CH340G board in Sri Lanka, how it differs from official DIP boards, and which sensors and motor drivers pair cleanly.",
    checklist: [
      "CH340G compatible boards run the exact same Arduino IDE sketches as official Uno R3 boards after installing the WCH CH340 driver.",
      "Confirm a USB-B cable is included in the listing before ordering—some budget listings sell the board bare.",
      "Use an external battery pack with an L298N driver for 4WD chassis motors; drawing motor current from the Uno 5V rail causes brownout resets.",
      "For first-semester labs with no parts yet, compare the full RFID starter kit total against buying a standalone board plus individual modules.",
    ],
    sections: [
      {
        heading: "1. CH340G SMD compatible board vs. official DIP Arduino Uno R3",
        paragraphs: [
          "Most university freshmen in Sri Lanka start with an Arduino Uno R3 compatible board (often labeled 'Normal' or 'CH340G' at Colombo electronics retailers) because it costs a fraction of an imported official Arduino board while running the identical ATmega328P microcontroller at 16MHz.",
          "The two main physical differences are the USB-serial interface chip (CH340G instead of ATmega16U2) and the SMD microcontroller package (soldered flat onto the PCB instead of a removable 28-pin DIP socket). For 99% of first- and second-year labs, sensors, and robotics builds, pinouts, libraries, and 5V shields work identically.",
        ],
        bullets: [
          "Driver setup: On Windows, install the official WCH CH341SER driver once, then verify a new COM port appears under Device Manager → Ports.",
          "USB-B cable check: Confirm the exact store listing states 'with USB cable' so you do not have to make a second trip for a printer-style USB-A to USB-B cable.",
          "Extra header rows: Many CH340G boards include extra unpopulated solder pads alongside the female headers—handy for permanent project wiring.",
        ],
      },
      {
        heading: "2. Powering 4WD robotics kits, L298N drivers, and servos safely",
        paragraphs: [
          "The single most common mistake in campus robotics competitions is powering DC gear motors or multiple SG90 servos directly from the Arduino Uno's onboard 5V pin. Motor stall current quickly exceeds the USB port's 500mA limit and triggers constant resets.",
          "Always separate logic power from motor power while tying their ground (GND) references together.",
        ],
        bullets: [
          "4WD Chassis + L298N: Feed 7.4V–12V (for example, a 2× 18650 Li-Ion pack with 2S BMS) into the L298N 12V terminal, connect L298N GND to Arduino GND, and keep motors off the Arduino 5V pin.",
          "Voltage drop awareness: The L298N drops roughly 1.5V–2V internally, so a 2S Li-Ion pack (7.4V–8.4V) gives much more consistent torque than four weak AA cells.",
          "3.3V exceptions: If your starter kit includes an MFRC-522 RFID reader, power it strictly from the Uno's 3.3V pin—5V will burn out the module.",
        ],
      },
      {
        heading: "3. Standalone board vs. Ultimate RFID Starter Kit",
        paragraphs: [
          "If your faculty syllabus already specifies an LCD, RFID reader, servo, ultrasonic sensor, breadboard, jumper wires, and resistor kit, an all-in-one starter box is usually 15–25% cheaper than buying each item separately—and includes a compartmentalized storage box for hostel or boarding-room organization.",
          "On the other hand, if you already own a breadboard and multimeter or are building a focused line-following robot, buying a standalone Uno R3 CH340G plus your exact chassis, L298N driver, and HC-SR04 sensor avoids paying for unused components.",
        ],
      },
    ],
    featuredSlugs: [
      "arduino-uno-r3-ch340",
      "arduino-uno-starter-kit-rfid",
      "hc-sr04-ultrasonic-sensor",
      "l298n-dual-motor-driver",
      "4wd-smart-robot-car-chassis",
      "18650-li-ion-cell-bms-2s-pack",
    ],
  },
  {
    slug: "student-laptop-upgrade",
    title: "Student Laptop Upgrade Guide in Sri Lanka: NVMe SSD, RAM & Tools",
    metaTitle: "Student Laptop SSD & RAM Upgrade Guide LK | UniMe",
    metaDescription:
      "Check M.2 NVMe slot support, DDR4 vs DDR5 SO-DIMM compatibility, and local Sri Lankan store pricing before upgrading your university laptop.",
    categorySlug: "laptop-accessories",
    categoryLabel: "Laptop & Desktop Accessories",
    author: "UniMe Engineering Team",
    datePublished: "2026-12-08",
    dateModified: "2026-12-08",
    readMinutes: 6,
    summary:
      "How to verify M.2 NVMe slot compatibility and DDR4 vs DDR5 SO-DIMM support before ordering laptop upgrade parts from Sri Lankan computer stores.",
    checklist: [
      "Check Windows Task Manager (Performance → Memory) to confirm memory generation (DDR4 vs DDR5), current speed, and used slots (e.g., 1 of 2).",
      "Check your laptop service manual for M.2 2280 NVMe (PCIe) support vs SATA-only M.2 slots before buying an NVMe SSD.",
      "PCIe 4.0 drives like the Kingston NV2 work in PCIe 3.0 laptops at PCIe 3.0 bandwidth; prioritize capacity (500GB vs 1TB) if dual-booting Ubuntu and Windows.",
      "Keep a PH0/PH00 precision driver and plastic spudger on hand, and disconnect the internal battery header before touching RAM or SSD slots.",
    ],
    sections: [
      {
        heading: "1. Verify RAM generation and open slots before buying SO-DIMM",
        paragraphs: [
          "For Sri Lankan CS, SE, and engineering students running Android Studio, Docker Desktop, IntelliJ IDEA, or VirtualBox, upgrading from 8GB to 16GB (or 24GB/32GB) RAM delivers the largest day-to-day responsiveness gain.",
          "Before comparing LKR prices across Colombo stores like Nanotek, Barclays, Sense.lk, or Redline Tech, confirm three details on your exact laptop model so you never buy an incompatible stick.",
        ],
        bullets: [
          "DDR4 vs. DDR5: DDR4 (260-pin, 2400–3200 MT/s) and DDR5 (262-pin, 4800–5600 MT/s) have different notch positions and are not interchangeable.",
          "Open slot vs. soldered RAM: Open Task Manager → Performance → Memory and look at 'Slots used' (for example, '1 of 2'). Ultra-thin laptops with LPDDR4X/LPDDR5 are fully soldered and cannot be upgraded.",
          "Speed matching: Buying a DDR4-3200 stick is safe for older DDR4-2666 laptops—it automatically downclocks to the motherboard's supported speed.",
        ],
      },
      {
        heading: "2. M.2 NVMe vs. M.2 SATA and PCIe 3.0 vs. PCIe 4.0",
        paragraphs: [
          "Almost all modern laptops use the M.2 2280 form factor (22mm wide by 80mm long), yet older entry-level laptops sometimes wire their M.2 slot for SATA only rather than PCIe NVMe. Always check your laptop's official maintenance PDF (search '<your model> hardware maintenance manual') to verify NVMe support.",
          "A PCIe 4.0 NVMe drive such as the Kingston NV2 500GB is backward-compatible with PCIe 3.0 slots and will run reliably up to PCIe 3.0 speeds (~3,500 MB/s). If you dual-boot Windows and Ubuntu or store datasets and Docker images, jumping straight to a 1TB drive like the Samsung 980 1TB saves you from running out of space before final-year project season.",
        ],
        bullets: [
          "Single-sided clearance: Thin laptops prefer single-sided M.2 2280 drives without tall heatsinks.",
          "Mounting screw: Many laptops with an empty secondary M.2 slot do not include the tiny M2×3mm standoff screw—check before closing the case.",
          "Warranty sticker check: Ask your Sri Lankan retailer whether self-upgrading RAM/SSD affects local warranty, or have their service counter install the part with a receipt.",
        ],
      },
      {
        heading: "3. Safe installation tools & campus backup power",
        paragraphs: [
          "Using an oversized kitchen screwdriver strips tiny PH00 laptop bottom-case screws quickly. A basic 115-in-1 magnetic precision kit with plastic spudgers prevents broken plastic clips and lets you disconnect the internal battery cable safely before seating RAM or an NVMe drive.",
          "Finally, if you study in a hostel or boarding place with occasional power interruptions, pairing a 65W GaN charger with a high-capacity USB-C power bank keeps phones, routers, and lab boards alive while protecting your study workflow.",
        ],
      },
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

export function getBuyingGuideBySlug(slug: string): BuyingGuide | null {
  return BUYING_GUIDES.find((g) => g.slug === slug) ?? null;
}
