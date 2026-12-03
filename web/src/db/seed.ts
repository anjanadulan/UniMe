import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { chatRooms, universities } from "./schema";

type UniversitySeed = {
  slug: string;
  name: string;
  shortName: string;
  allowedEmailDomains: string[];
};

export const SRI_LANKA_UNIVERSITIES: UniversitySeed[] = [
  // State Universities & Institutes
  {
    slug: "uom",
    name: "University of Moratuwa",
    shortName: "UOM",
    allowedEmailDomains: ["uom.lk"],
  },
  {
    slug: "uoc",
    name: "University of Colombo",
    shortName: "UOC",
    allowedEmailDomains: ["cmb.ac.lk", "stu.cmb.ac.lk", "sci.cmb.ac.lk"],
  },
  {
    slug: "ucsc",
    name: "University of Colombo School of Computing",
    shortName: "UCSC",
    allowedEmailDomains: ["ucsc.cmb.ac.lk", "stu.ucsc.cmb.ac.lk"],
  },
  {
    slug: "uop",
    name: "University of Peradeniya",
    shortName: "UOP",
    allowedEmailDomains: ["pdn.ac.lk", "eng.pdn.ac.lk", "sci.pdn.ac.lk"],
  },
  {
    slug: "usj",
    name: "University of Sri Jayewardenepura",
    shortName: "USJ",
    allowedEmailDomains: ["sjp.ac.lk", "fot.sjp.ac.lk", "eng.sjp.ac.lk"],
  },
  {
    slug: "uok",
    name: "University of Kelaniya",
    shortName: "UOK",
    allowedEmailDomains: ["kln.ac.lk", "stu.kln.ac.lk"],
  },
  {
    slug: "uor",
    name: "University of Ruhuna",
    shortName: "UOR",
    allowedEmailDomains: ["ruh.ac.lk", "engug.ruh.ac.lk", "fot.ruh.ac.lk"],
  },
  {
    slug: "wusl",
    name: "Wayamba University of Sri Lanka",
    shortName: "WUSL",
    allowedEmailDomains: ["wyb.ac.lk"],
  },
  {
    slug: "susl",
    name: "Sabaragamuwa University of Sri Lanka",
    shortName: "SUSL",
    allowedEmailDomains: ["sab.ac.lk", "std.appsc.sab.ac.lk", "std.foc.sab.ac.lk"],
  },
  {
    slug: "rusl",
    name: "Rajarata University of Sri Lanka",
    shortName: "RUSL",
    allowedEmailDomains: ["rjt.ac.lk", "tec.rjt.ac.lk"],
  },
  {
    slug: "uoj",
    name: "University of Jaffna",
    shortName: "UOJ",
    allowedEmailDomains: ["jfn.ac.lk", "univ.jfn.ac.lk", "eng.jfn.ac.lk"],
  },
  {
    slug: "eusl",
    name: "Eastern University, Sri Lanka",
    shortName: "EUSL",
    allowedEmailDomains: ["esn.ac.lk"],
  },
  {
    slug: "seusl",
    name: "South Eastern University of Sri Lanka",
    shortName: "SEUSL",
    allowedEmailDomains: ["seu.ac.lk"],
  },
  {
    slug: "uwu",
    name: "Uva Wellassa University",
    shortName: "UWU",
    allowedEmailDomains: ["uwu.ac.lk", "std.uwu.ac.lk"],
  },
  {
    slug: "ousl",
    name: "The Open University of Sri Lanka",
    shortName: "OUSL",
    allowedEmailDomains: ["ou.ac.lk", "ousl.lk"],
  },
  {
    slug: "uov",
    name: "University of Vavuniya",
    shortName: "UOV",
    allowedEmailDomains: ["vau.ac.lk"],
  },
  {
    slug: "uvpa",
    name: "University of the Visual and Performing Arts",
    shortName: "UVPA",
    allowedEmailDomains: ["vpa.ac.lk"],
  },
  {
    slug: "kdu",
    name: "General Sir John Kotelawala Defence University",
    shortName: "KDU",
    allowedEmailDomains: ["kdu.ac.lk"],
  },
  {
    slug: "univotec",
    name: "University of Vocational Technology",
    shortName: "UoVT",
    allowedEmailDomains: ["univotec.ac.lk"],
  },

  // Private & Non-State Higher Education Institutes
  {
    slug: "sliit",
    name: "Sri Lanka Institute of Information Technology",
    shortName: "SLIIT",
    allowedEmailDomains: ["my.sliit.lk", "sliit.lk"],
  },
  {
    slug: "nsbm",
    name: "NSBM Green University",
    shortName: "NSBM",
    allowedEmailDomains: ["students.nsbm.ac.lk", "nsbm.ac.lk"],
  },
  {
    slug: "iit",
    name: "Informatics Institute of Technology",
    shortName: "IIT",
    allowedEmailDomains: ["iit.ac.lk"],
  },
  {
    slug: "apiit",
    name: "Asia Pacific Institute of Information Technology",
    shortName: "APIIT",
    allowedEmailDomains: ["apiit.lk", "students.apiit.lk"],
  },
  {
    slug: "cinec",
    name: "CINEC Campus",
    shortName: "CINEC",
    allowedEmailDomains: ["cinec.edu"],
  },
  {
    slug: "nibm",
    name: "National Institute of Business Management",
    shortName: "NIBM",
    allowedEmailDomains: ["student.nibm.lk", "nibm.lk"],
  },
  {
    slug: "sltc",
    name: "SLTC Research University",
    shortName: "SLTC",
    allowedEmailDomains: ["sltc.ac.lk"],
  },
  {
    slug: "horizon",
    name: "Horizon Campus",
    shortName: "Horizon",
    allowedEmailDomains: ["horizoncampus.edu.lk"],
  },
  {
    slug: "icbt",
    name: "ICBT Campus",
    shortName: "ICBT",
    allowedEmailDomains: ["icbtcampus.edu.lk", "icbt.lk"],
  },
  {
    slug: "esoft",
    name: "ESOFT Metro Campus",
    shortName: "ESOFT",
    allowedEmailDomains: ["esoft.lk"],
  },
  {
    slug: "kiu",
    name: "KIU Sri Lanka",
    shortName: "KIU",
    allowedEmailDomains: ["kiu.ac.lk"],
  },
  {
    slug: "anc",
    name: "ANC Education",
    shortName: "ANC",
    allowedEmailDomains: ["ancedu.com"],
  },
];

async function seed() {
  const url = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error("Missing DATABASE_URL or DATABASE_URL_UNPOOLED in environment.");
  }

  const client = neon(url);
  const db = drizzle(client);

  await db
    .insert(universities)
    .values(
      SRI_LANKA_UNIVERSITIES.map((uni) => ({
        ...uni,
        isActive: true,
      }))
    )
    .onConflictDoUpdate({
      target: universities.slug,
      set: {
        name: sql`excluded.name`,
        shortName: sql`excluded.short_name`,
        allowedEmailDomains: sql`excluded.allowed_email_domains`,
        isActive: sql`excluded.is_active`,
      },
    });

  await db
    .insert(chatRooms)
    .values({
      slug: "general",
      name: "Campus Lounge",
      description:
        "All-in student group chat across Sri Lankan universities. English & emojis only.",
      isActive: true,
    })
    .onConflictDoNothing({ target: chatRooms.slug });

  console.log(`Seeded ${SRI_LANKA_UNIVERSITIES.length} Sri Lankan universities and default chat room.`);
}

seed().catch((err) => {
  console.error("Failed to seed universities:", err);
  process.exit(1);
});
