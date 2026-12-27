import type { Team } from "./types";

/**
 * UNIBEN's faculties and their departments, taken in December 2026 from the student
 * portal and the faculties' own websites. An empty list means the departments
 * couldn't be confirmed. `npm run db:setup` loads these into an empty database;
 * after that, staff keep them up to date under Faculties and departments.
 */
type Entry = [id: string, name: string, code: string, color: string, departments: Record<string, string>];
const FACULTIES: Entry[] = [
  ["agriculture", "Agriculture", "AGR", "#3d7a1f", { AEE: "Agricultural Economics and Extension Services", ANS: "Animal Science", FIS: "Aquaculture and Fisheries Management", CRS: "Crop Science", FOD: "Food Science and Nutrition", FWM: "Forest Resources and Wildlife Management", SOS: "Soil Science" }],
  ["arts", "Arts", "ART", "#a62a78", { ENL: "English and Literature", FOL: "Foreign Languages", HIS: "History and International Studies", LIN: "Linguistics Studies", MAC: "Mass Communication", PHL: "Philosophy", REL: "Religions", THR: "Theatre Arts" }],
  ["basic-medical-sciences", "Basic Medical Sciences", "BMS", "#b0413e", { ANA: "Anatomy", MBC: "Medical Biochemistry", MLS: "Medical Laboratory Science", PHS: "Physiology", PST: "Physiotherapy", RAD: "Radiography" }],
  ["computing", "Computing", "CIS", "#2b6f8f", {}],
  ["dentistry", "Dentistry", "DEN", "#4b6a78", {}],
  ["education", "Education", "EDU", "#8a5a14", { ADT: "Adult Education", CIT: "Curriculum and Instructional Technology", EECP: "Educational Evaluation and Counselling Psychology", DEF: "Educational Foundations", DEM: "Educational Management", HSE: "Health, Safety and Environmental Education", HKS: "Human Kinetics and Sports Science" }],
  ["engineering", "Engineering", "ENG", "#1f5fbf", { CHE: "Chemical Engineering", CVE: "Civil Engineering", CPE: "Computer Engineering", EEE: "Electrical/Electronic Engineering", MAR: "Marine Engineering", MME: "Materials and Metallurgical Engineering", MCH: "Mechanical Engineering", MCT: "Mechatronics Engineering", PEE: "Petroleum Engineering", PRE: "Production Engineering" }],
  ["environmental-sciences", "Environmental Sciences", "ENV", "#2f7a52", { ARC: "Architecture", ESM: "Estate Management", FAA: "Fine Art", GEM: "Geomatics", QSV: "Quantity Surveying" }],
  ["law", "Law", "LAW", "#20262e", { CIL: "Commercial and Industrial Law", JIL: "Jurisprudence and International Law", PPL: "Private and Property Law", PUL: "Public Law" }],
  ["life-sciences", "Life Sciences", "LSC", "#5a4fc4", { AEB: "Animal and Environmental Biology", BCH: "Biochemistry", EMT: "Environmental Management and Toxicology", MCB: "Microbiology", OPT: "Optometry", PBB: "Plant Biology and Biotechnology", SLT: "Science Laboratory Technology" }],
  ["management-sciences", "Management Sciences", "MGT", "#a85a08", { ACC: "Accounting", ACT: "Actuarial Science", BNF: "Banking and Finance", BUS: "Business Administration", ENT: "Entrepreneurship", HRM: "Human Resource Management", INS: "Insurance", MKT: "Marketing", TAX: "Taxation" }],
  ["media-and-communication-studies", "Media and Communication Studies", "MCS", "#96356b", {}],
  ["medicine", "Medicine", "MED", "#a3262a", {}],
  ["nursing-sciences", "Nursing Sciences", "NSC", "#2d6fa8", {}],
  ["pharmacy", "Pharmacy", "PHA", "#1f7a6a", { PCN: "Clinical Pharmacy and Pharmacy Practice", PCH: "Pharmaceutical Chemistry", PMB: "Pharmaceutical Microbiology and Biotechnology", PCT: "Pharmaceutics and Pharmaceutical Technology", PCG: "Pharmacognosy", PCO: "Pharmacology and Toxicology" }],
  ["physical-sciences", "Physical Sciences", "PSC", "#3a56b0", { CHM: "Chemistry", CSC: "Computer Science", GLY: "Geology", MTH: "Mathematics", PHY: "Physics", STA: "Statistics" }],
  ["social-sciences", "Social Sciences", "SSC", "#0b7a6f", { ECO: "Economics", GRP: "Geography and Regional Planning", POL: "Political Science", PAD: "Public Administration", SWK: "Social Work", SOC: "Sociology and Anthropology" }],
  ["veterinary-medicine", "Veterinary Medicine", "VNM", "#6b5b2a", {}],
  ["vocational-and-technical-education", "Vocational and Technical Education", "VTE", "#7a4a2a", { AED: "Agricultural Science Education and Fine and Applied Arts Education", BED: "Business Education", HEE: "Home Economics, Hospitality and Tourism Education", ITE: "Industrial and Technical Education" }],
];
const COLOURS = ["#1f5fbf", "#a3262a", "#3d7a1f", "#a85a08", "#5a4fc4", "#0b7a6f", "#a62a78", "#4b5563", "#8a5a14", "#2b6f8f"];

export const defaultTeams = (): Team[] =>
  FACULTIES.flatMap(([id, name, code, color, departments]) => [
    { id, name, code, color, facultyId: null },
    ...Object.entries(departments).map(([code, name], i) => ({
      id: `${id}-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
      name,
      code,
      color: COLOURS[i % COLOURS.length],
      facultyId: id,
    })),
  ]);
