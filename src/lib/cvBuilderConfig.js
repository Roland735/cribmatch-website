import { ZIMBABWE_JOB_GROUPS, ZIMBABWE_SKILL_LABELS, ZIMBABWE_TARGET_JOBS, ZIMBABWE_TASK_LABELS } from "./zimCvJobs.js";

export const APPLICATION_TYPES = [
  { id: "employment", title: "Employment" },
  { id: "industrial_attachment", title: "Industrial attachment" },
  { id: "internship", title: "Internship" },
  { id: "apprenticeship", title: "Apprenticeship" },
  { id: "other", title: "Other application" },
];

export const EXPERIENCE_TYPES = [
  { id: "paid", title: "Paid or contract work" },
  { id: "casual", title: "Casual work or family business" },
  { id: "self_employed", title: "Self-employment" },
  { id: "volunteering", title: "Volunteering or community work" },
  { id: "other", title: "Other work or practical activity" },
];

export const CV_TEMPLATES = [
  { id: "elegant", title: "Elegant", description: "Soft rose, serif headings and a left sidebar." },
  { id: "classic", title: "Classic", description: "Warm ivory, navy and serif headings." },
  { id: "modern", title: "Modern", description: "A deep teal banner with mint accents." },
  { id: "compact", title: "Compact", description: "Terracotta details and tighter spacing." },
  { id: "stylish", title: "Stylish", description: "Plum and gold with a bold header and right sidebar." },
];

export const ORIGINAL_CV_ROLES = [
  {
    id: "domestic_worker",
    title: "Domestic worker",
    tasks: ["household_cleaning", "laundry", "ironing", "cooking", "childcare", "shopping_errands"],
    skills: ["cleaning", "laundry", "ironing", "cooking", "childcare", "household_organisation"],
  },
  {
    id: "cleaner",
    title: "Cleaner",
    tasks: ["cleaning", "sanitising", "waste_disposal", "restocking_supplies", "equipment_care", "opening_closing"],
    skills: ["cleaning", "sanitising", "safe_product_use", "time_management", "attention_to_detail"],
  },
  {
    id: "shop_assistant",
    title: "Shop assistant",
    tasks: ["customer_help", "shelf_replenishment", "product_displays", "shop_cleaning", "price_labelling", "stock_checks"],
    skills: ["customer_service", "product_knowledge", "merchandising", "teamwork", "communication"],
  },
  {
    id: "cashier",
    title: "Cashier",
    tasks: ["customer_help", "checkout_assistance", "order_packing", "queue_support", "counter_cleaning"],
    skills: ["customer_service", "accuracy", "basic_numeracy", "communication", "attention_to_detail"],
  },
  {
    id: "receptionist",
    title: "Receptionist",
    tasks: ["visitor_greeting", "phone_answering", "appointment_support", "message_taking", "filing", "front_desk_organisation"],
    skills: ["communication", "customer_service", "organisation", "telephone_etiquette", "confidentiality"],
  },
  {
    id: "driver",
    title: "Driver",
    tasks: ["passenger_transport", "deliveries", "vehicle_checks", "route_following", "vehicle_cleaning", "trip_records"],
    skills: ["safe_driving", "navigation", "punctuality", "vehicle_care", "route_planning"],
  },
  {
    id: "security_guard",
    title: "Security guard",
    tasks: ["access_checks", "visitor_register", "patrols", "incident_reporting", "gate_duty", "handover_records"],
    skills: ["observation", "report_writing", "communication", "following_procedures", "alertness"],
  },
  {
    id: "waiter",
    title: "Waiter or waitress",
    tasks: ["table_service", "order_taking", "table_setup", "cleaning_tables", "food_running", "customer_queries"],
    skills: ["customer_service", "communication", "teamwork", "time_management", "attention_to_detail"],
  },
  {
    id: "general_hand",
    title: "General hand",
    tasks: ["manual_assistance", "loading_unloading", "site_cleaning", "stock_movement", "basic_maintenance", "following_instructions"],
    skills: ["manual_work", "teamwork", "reliability", "following_instructions", "workplace_safety"],
  },
  {
    id: "administration",
    title: "Administration",
    tasks: ["filing", "data_entry", "document_preparation", "record_keeping", "phone_answering", "office_organisation"],
    skills: ["organisation", "data_entry", "communication", "record_keeping", "word_processing"],
  },
  {
    id: "accounting",
    title: "Accounting",
    tasks: ["document_filing", "data_entry", "invoice_support", "receipt_organisation", "spreadsheet_updates"],
    skills: ["basic_accounting", "basic_numeracy", "spreadsheet_use", "accuracy", "record_keeping"],
  },
  {
    id: "it",
    title: "IT and technology",
    tasks: ["user_support", "device_setup", "software_installation", "basic_troubleshooting", "data_entry", "technical_documentation"],
    skills: ["computer_literacy", "technical_support", "troubleshooting", "documentation", "basic_networking"],
  },
  {
    id: "school_teacher",
    title: "School teacher",
    tasks: ["lesson_plans", "class_teaching", "marking_work", "learner_support", "progress_records", "school_clubs"],
    skills: ["lesson_planning", "class_management", "assessment", "teaching_materials", "record_keeping"],
  },
  {
    id: "other",
    title: "Other",
    tasks: ["communication", "following_instructions", "teamwork", "organisation", "problem_solving"],
    skills: ["communication", "following_instructions", "teamwork", "organisation", "problem_solving"],
  },
];

const customRole = ORIGINAL_CV_ROLES.at(-1);
export const ROLE_LIBRARY = [...ORIGINAL_CV_ROLES.slice(0, -1), ...ZIMBABWE_TARGET_JOBS, customRole];
export const TARGET_JOB_GROUPS = ZIMBABWE_JOB_GROUPS.map(({ title, ids }) => ({
  title,
  roles: ids.map(getRoleConfig),
}));

export const TASK_LABELS = {
  ...ZIMBABWE_TASK_LABELS,
  lesson_plans: "Planning lessons",
  class_teaching: "Teaching classes",
  marking_work: "Marking learners' work",
  learner_support: "Supporting individual learners",
  progress_records: "Recording learner progress",
  school_clubs: "Supporting school clubs",
  household_cleaning: "Household cleaning",
  laundry: "Laundry",
  ironing: "Ironing",
  cooking: "Cooking",
  childcare: "Childcare",
  shopping_errands: "Shopping and household errands",
  cleaning: "Cleaning",
  sanitising: "Sanitising work areas",
  waste_disposal: "Waste disposal",
  restocking_supplies: "Restocking supplies",
  equipment_care: "Caring for cleaning equipment",
  opening_closing: "Opening or closing the workplace",
  customer_help: "Helping customers",
  shelf_replenishment: "Replenishing shelves",
  product_displays: "Arranging product displays",
  shop_cleaning: "Keeping the shop tidy",
  price_labelling: "Labelling products",
  stock_checks: "Checking stock",
  checkout_assistance: "Assisting at the checkout",
  order_packing: "Packing orders",
  queue_support: "Helping manage queues",
  counter_cleaning: "Keeping the counter clean",
  visitor_greeting: "Greeting visitors",
  phone_answering: "Answering calls",
  appointment_support: "Helping with appointments",
  message_taking: "Taking messages",
  filing: "Filing documents",
  front_desk_organisation: "Organising the front desk",
  passenger_transport: "Transporting passengers",
  deliveries: "Making deliveries",
  vehicle_checks: "Checking the vehicle before trips",
  route_following: "Following assigned routes",
  vehicle_cleaning: "Keeping the vehicle clean",
  trip_records: "Keeping trip records",
  access_checks: "Checking access to the premises",
  visitor_register: "Maintaining a visitor register",
  patrols: "Carrying out patrols",
  incident_reporting: "Reporting incidents",
  gate_duty: "Gate duty",
  handover_records: "Recording shift handovers",
  table_service: "Serving tables",
  order_taking: "Taking orders",
  table_setup: "Preparing tables",
  cleaning_tables: "Cleaning tables",
  food_running: "Delivering orders to tables",
  customer_queries: "Responding to customer questions",
  manual_assistance: "Providing manual assistance",
  loading_unloading: "Loading and unloading items",
  site_cleaning: "Keeping work areas clean",
  stock_movement: "Moving stock",
  basic_maintenance: "Helping with basic maintenance",
  following_instructions: "Following instructions and procedures",
  data_entry: "Entering information",
  document_preparation: "Preparing documents",
  record_keeping: "Keeping records organised",
  office_organisation: "Organising office materials",
  document_filing: "Filing documents",
  invoice_support: "Assisting with invoice records",
  receipt_organisation: "Organising receipts",
  spreadsheet_updates: "Updating spreadsheets",
  user_support: "Helping users with basic technical issues",
  device_setup: "Setting up devices",
  software_installation: "Installing software",
  basic_troubleshooting: "Troubleshooting basic issues",
  technical_documentation: "Writing technical notes",
  communication: "Communicating clearly",
  teamwork: "Working with a team",
  organisation: "Keeping tasks and materials organised",
  problem_solving: "Solving routine problems",
};

export const SKILL_LABELS = {
  ...ZIMBABWE_SKILL_LABELS,
  lesson_planning: "Lesson planning",
  class_management: "Classroom management",
  assessment: "Learner assessment",
  teaching_materials: "Preparing teaching materials",
  cleaning: "Cleaning",
  laundry: "Laundry",
  ironing: "Ironing",
  cooking: "Cooking",
  childcare: "Childcare",
  household_organisation: "Household organisation",
  sanitising: "Sanitising",
  safe_product_use: "Safe use of cleaning products",
  time_management: "Time management",
  attention_to_detail: "Attention to detail",
  customer_service: "Customer service",
  product_knowledge: "Product knowledge",
  merchandising: "Merchandising",
  teamwork: "Teamwork",
  communication: "Communication",
  accuracy: "Accuracy",
  basic_numeracy: "Basic numeracy",
  organisation: "Organisation",
  telephone_etiquette: "Telephone etiquette",
  confidentiality: "Confidentiality",
  safe_driving: "Safe driving",
  navigation: "Navigation",
  punctuality: "Punctuality",
  vehicle_care: "Vehicle care",
  route_planning: "Route planning",
  observation: "Observation",
  report_writing: "Report writing",
  following_procedures: "Following procedures",
  alertness: "Alertness",
  reliability: "Reliability",
  manual_work: "Manual work",
  workplace_safety: "Workplace safety awareness",
  data_entry: "Data entry",
  record_keeping: "Record keeping",
  word_processing: "Word processing",
  basic_accounting: "Basic accounting coursework or skills",
  spreadsheet_use: "Using spreadsheets",
  computer_literacy: "Computer literacy",
  technical_support: "Technical support",
  troubleshooting: "Troubleshooting",
  documentation: "Documentation",
  basic_networking: "Basic networking knowledge",
  following_instructions: "Following instructions",
  problem_solving: "Problem solving",
};

export const PERSONAL_QUALITY_OPTIONS = [
  { id: "punctual", title: "Punctual" },
  { id: "willing_to_learn", title: "Willing to learn" },
  { id: "patient", title: "Patient" },
  { id: "organised", title: "Organised" },
  { id: "team_oriented", title: "Comfortable working in a team" },
  { id: "follows_instructions", title: "Comfortable following instructions" },
  { id: "careful", title: "Careful and attentive" },
];

export const EDUCATION_LEVELS = [
  { id: "grade7", title: "Grade 7" },
  { id: "olevel", title: "O Level" },
  { id: "alevel", title: "A Level" },
  { id: "certificate", title: "Certificate" },
  { id: "diploma", title: "Diploma" },
  { id: "degree", title: "Degree" },
  { id: "trade_training", title: "Trade or vocational training" },
  { id: "other", title: "Other" },
];

export const EDUCATION_STATUSES = [
  { id: "completed", title: "Completed" },
  { id: "current", title: "Currently studying" },
  { id: "incomplete", title: "Attended, not completed" },
];

export const AWARDING_BODIES = [
  { id: "zimsec", title: "ZIMSEC" },
  { id: "cambridge", title: "Cambridge" },
  { id: "other", title: "Other or not applicable" },
];

export const LANGUAGE_PROFICIENCIES = [
  { id: "basic", title: "Basic" },
  { id: "conversational", title: "Conversational" },
  { id: "fluent", title: "Fluent" },
];

export function getRoleConfig(roleId) {
  return ROLE_LIBRARY.find((role) => role.id === roleId) || ROLE_LIBRARY[ROLE_LIBRARY.length - 1];
}

export function optionsForRole(roleId, source, labels) {
  return getRoleConfig(roleId)[source].map((id) => ({ id, title: labels[id] || id }));
}

export function createEmptyCandidateFacts() {
  return {
    schemaVersion: 2,
    template: "elegant",
    goal: {
      applicationType: "employment",
      targetRoleId: "other",
      targetRole: "",
      targetField: "",
      attachmentStartDate: "",
      attachmentDuration: "",
    },
    candidate: { fullName: "", phone: "", email: "", town: "", suburb: "" },
    experienceTypes: [],
    workExperience: [],
    practicalTasks: [],
    education: [],
    coursework: [],
    selectedSkills: [],
    otherSkills: "",
    personalQualities: [],
    languages: [],
    availability: "",
    projects: [],
    volunteering: [],
    awards: [],
    references: [],
    writingPreferences: {
      objectiveMode: "write_for_me",
      objectiveText: "",
      includeObjective: true,
      profileMode: "write_for_me",
      profileText: "",
      dutiesMode: "write_for_me",
      projectMode: "write_for_me",
      skillsMode: "write_for_me",
      aiConsent: false,
    },
  };
}
