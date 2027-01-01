/** Preset subject icons (docs/specs/05-ui-style-and-avatars.md). Ids are stored in topics.icon, so never rename one. */
export const SUBJECT_ICONS = {
  book: "Book",
  "open-book": "Reading",
  pen: "Writing",
  translate: "Languages",
  scroll: "History",
  crown: "Monarchy",
  sword: "Battles",
  bank: "Politics",
  scales: "Law",
  globe: "Geography",
  mountains: "Geology",
  weather: "Weather",
  planet: "Astronomy",
  calculator: "Maths",
  ruler: "Geometry",
  function: "Algebra",
  sigma: "Statistics",
  atom: "Physics",
  lightning: "Electricity",
  thermometer: "Thermodynamics",
  flask: "Chemistry",
  microscope: "Biology",
  dna: "Genetics",
  leaf: "Environment",
  plant: "Botany",
  paw: "Animals",
  brain: "Psychology",
  heartbeat: "Medicine",
  pill: "Pharmacy",
  code: "Programming",
  database: "Databases",
  chip: "Electronics",
  robot: "Robotics",
  gear: "Engineering",
  compass: "Drawing",
  buildings: "Architecture",
  chart: "Economics",
  briefcase: "Business",
  palette: "Art",
  music: "Music",
} as const;

export type SubjectIcon = keyof typeof SUBJECT_ICONS;
export const DEFAULT_ICON: SubjectIcon = "book";

export function isSubjectIcon(value: unknown): value is SubjectIcon {
  return typeof value === "string" && Object.hasOwn(SUBJECT_ICONS, value);
}
