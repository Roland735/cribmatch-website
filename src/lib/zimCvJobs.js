const profiles = {
  retail: [
    ["Helping customers compare products", "Checking stock and prices", "Recording sales or enquiries", "Preparing displays or orders"],
    ["Customer service", "Product knowledge", "Stock control", "Sales support"],
  ],
  office: [
    ["Preparing correspondence", "Maintaining records", "Coordinating meetings and schedules", "Responding to enquiries"],
    ["Office administration", "Records management", "Professional communication", "Spreadsheet use"],
  ],
  finance: [
    ["Reconciliation of records", "Processing invoices or receipts", "Preparing finance reports", "Maintaining supporting documents"],
    ["Financial record keeping", "Reconciliation", "Spreadsheet analysis", "Attention to detail"],
  ],
  people: [
    ["Scheduling interviews or training", "Updating staff records", "Responding to staff enquiries", "Preparing personnel reports"],
    ["People administration", "Confidentiality", "Record keeping", "Communication"],
  ],
  health: [
    ["Supporting patients or clients", "Maintaining confidential records", "Following infection prevention procedures", "Coordinating with the care team"],
    ["Patient communication", "Infection prevention", "Clinical documentation", "Teamwork"],
  ],
  laboratory: [
    ["Receiving or labelling samples", "Recording results", "Checking equipment and supplies", "Following quality and safety procedures"],
    ["Sample handling", "Quality control", "Laboratory documentation", "Workplace safety"],
  ],
  pharmacy: [
    ["Managing medicine stock", "Checking expiry dates", "Maintaining dispensing records", "Providing information within the role's scope"],
    ["Pharmacy stock control", "Prescription records", "Patient communication", "Attention to detail"],
  ],
  education: [
    ["Preparing learning activities", "Supporting learners", "Recording progress", "Communicating with families or colleagues"],
    ["Lesson preparation", "Learner support", "Classroom management", "Assessment"],
  ],
  technology: [
    ["Resolving technical requests", "Testing systems or applications", "Documenting configuration changes", "Tracking incidents and fixes"],
    ["Troubleshooting", "Technical documentation", "System testing", "User support"],
  ],
  software: [
    ["Developing or testing software", "Reviewing changes", "Fixing reported issues", "Documenting releases"],
    ["Version control", "Software testing", "Debugging", "Technical documentation"],
  ],
  data: [
    ["Cleaning and validating records", "Preparing reports or dashboards", "Tracking performance measures", "Documenting data sources"],
    ["Data analysis", "Data quality", "Reporting", "Spreadsheet analysis"],
  ],
  delivery: [
    ["Planning trips or deliveries", "Completing vehicle checks", "Recording collections and deliveries", "Handling delivery paperwork"],
    ["Safe driving", "Route planning", "Vehicle checks", "Transport documentation"],
  ],
  supply: [
    ["Checking goods against records", "Tracking orders and deliveries", "Updating inventory data", "Preparing stock or procurement reports"],
    ["Inventory control", "Supply documentation", "Order tracking", "Stock reconciliation"],
  ],
  trades: [
    ["Reading job specifications", "Installing or repairing components", "Checking tools and equipment", "Recording work completed"],
    ["Reading technical drawings", "Tool handling", "Fault finding", "Workplace safety"],
  ],
  construction: [
    ["Reviewing drawings or work plans", "Checking materials and progress", "Recording site measurements", "Following site safety procedures"],
    ["Construction documentation", "Site coordination", "Measurement", "Workplace safety"],
  ],
  industrial: [
    ["Completing pre-start checks", "Monitoring machines or production", "Recording output and defects", "Reporting faults and safety concerns"],
    ["Equipment checks", "Production reporting", "Quality checks", "Workplace safety"],
  ],
  agriculture: [
    ["Checking crops or livestock", "Maintaining production records", "Using or caring for farm equipment", "Supporting harvest or animal care"],
    ["Farm record keeping", "Farm equipment care", "Production monitoring", "Workplace safety"],
  ],
  hospitality: [
    ["Preparing for guest arrivals or service", "Responding to guest requests", "Checking service areas and supplies", "Following hygiene procedures"],
    ["Guest service", "Teamwork", "Hygiene practices", "Service coordination"],
  ],
  kitchen: [
    ["Preparing food or ingredients", "Organising kitchen stock", "Following food safety procedures", "Checking portions and presentation"],
    ["Food preparation", "Food hygiene", "Portion control", "Kitchen stock control"],
  ],
  community: [
    ["Coordinating community activities", "Collecting and checking programme information", "Liaising with local partners", "Preparing activity reports"],
    ["Community engagement", "Programme coordination", "Data collection", "Report writing"],
  ],
  communications: [
    ["Preparing content or campaign materials", "Responding to enquiries", "Tracking audience or campaign results", "Maintaining editorial records"],
    ["Writing and editing", "Content planning", "Audience engagement", "Campaign reporting"],
  ],
};

const groups = [
  ["Retail, sales and customer service", ["shop_assistant", "cashier"], [
    ["sales_representative", "Sales representative", "retail"], ["sales_assistant", "Sales assistant", "retail"],
    ["customer_service_agent", "Customer service agent", "retail"], ["call_centre_agent", "Call centre agent", "retail"],
    ["retail_supervisor", "Retail supervisor", "retail"], ["merchandiser", "Merchandiser", "retail"],
  ]],
  ["Finance, banking and insurance", ["accounting"], [
    ["accountant", "Accountant", "finance"], ["accounts_clerk", "Accounts clerk", "finance"],
    ["finance_assistant", "Finance assistant", "finance"], ["bookkeeper", "Bookkeeper", "finance"],
    ["auditor", "Auditor", "finance"], ["bank_teller", "Bank teller", "finance"],
    ["credit_officer", "Credit officer", "finance"], ["payroll_officer", "Payroll officer", "finance"],
  ]],
  ["Administration, HR and legal", ["administration", "receptionist"], [
    ["office_administrator", "Office administrator", "office"], ["executive_assistant", "Executive assistant", "office"],
    ["records_clerk", "Records clerk", "office"], ["data_entry_clerk", "Data entry clerk", "office"],
    ["human_resources_officer", "Human resources officer", "people"], ["legal_assistant", "Legal assistant", "office"],
  ]],
  ["Healthcare and care work", [], [
    ["registered_nurse", "Registered nurse", "health"], ["nurse_aide", "Nurse aide", "health"],
    ["caregiver", "Caregiver", "health"], ["midwife", "Midwife", "health"],
    ["medical_doctor", "Medical doctor", "health"], ["pharmacist", "Pharmacist", "pharmacy"],
    ["pharmacy_technician", "Pharmacy technician", "pharmacy"], ["medical_lab_technician", "Medical laboratory technician", "laboratory"],
    ["medical_records_clerk", "Medical records clerk", "office"],
  ]],
  ["Education and training", ["school_teacher"], [
    ["ecd_teacher", "ECD teacher", "education"], ["primary_school_teacher", "Primary school teacher", "education"],
    ["secondary_school_teacher", "Secondary school teacher", "education"], ["teaching_assistant", "Teaching assistant", "education"],
    ["lecturer", "Lecturer", "education"],
  ]],
  ["ICT, software and data", ["it"], [
    ["it_support_technician", "IT support technician", "technology"], ["network_technician", "Network technician", "technology"],
    ["software_developer", "Software developer", "software"], ["web_developer", "Web developer", "software"],
    ["data_analyst", "Data analyst", "data"], ["systems_administrator", "Systems administrator", "technology"],
    ["cybersecurity_analyst", "Cybersecurity analyst", "technology"],
  ]],
  ["Transport, logistics and procurement", ["driver"], [
    ["truck_driver", "Class 2 truck driver", "delivery"], ["delivery_driver", "Delivery driver", "delivery"],
    ["forklift_operator", "Forklift operator", "industrial"], ["warehouse_assistant", "Warehouse assistant", "supply"],
    ["stores_clerk", "Stores clerk", "supply"], ["dispatch_clerk", "Dispatch clerk", "supply"],
    ["logistics_officer", "Logistics officer", "supply"], ["procurement_officer", "Procurement officer", "supply"],
    ["clearing_agent", "Clearing and forwarding agent", "supply"],
  ]],
  ["Construction, engineering and trades", ["general_hand"], [
    ["electrician", "Electrician", "trades"], ["solar_installer", "Solar installer", "trades"],
    ["plumber", "Plumber", "trades"], ["welder", "Welder", "trades"], ["fitter_and_turner", "Fitter and turner", "trades"],
    ["motor_mechanic", "Motor mechanic", "trades"], ["diesel_mechanic", "Diesel mechanic", "trades"],
    ["bricklayer", "Bricklayer", "construction"], ["carpenter", "Carpenter", "trades"],
    ["civil_engineering_technician", "Civil engineering technician", "construction"],
    ["quantity_surveyor", "Quantity surveyor", "construction"],
  ]],
  ["Mining and manufacturing", [], [
    ["plant_operator", "Plant operator", "industrial"], ["machine_operator", "Machine operator", "industrial"],
    ["production_assistant", "Production assistant", "industrial"], ["mining_technician", "Mining technician", "industrial"],
    ["mine_surveyor", "Mine surveyor", "construction"], ["metallurgy_technician", "Metallurgy technician", "laboratory"],
    ["quality_control_technician", "Quality control technician", "industrial"], ["safety_officer", "Health and safety officer", "industrial"],
  ]],
  ["Agriculture and agribusiness", [], [
    ["farm_worker", "Farm worker", "agriculture"], ["farm_supervisor", "Farm supervisor", "agriculture"],
    ["agricultural_extension_officer", "Agricultural extension officer", "agriculture"], ["agronomist", "Agronomist", "agriculture"],
    ["livestock_attendant", "Livestock attendant", "agriculture"], ["irrigation_technician", "Irrigation technician", "trades"],
    ["agribusiness_officer", "Agribusiness officer", "agriculture"],
  ]],
  ["Hospitality, tourism and food service", ["waiter"], [
    ["chef", "Chef", "kitchen"], ["cook", "Cook", "kitchen"], ["baker", "Baker", "kitchen"],
    ["kitchen_assistant", "Kitchen assistant", "kitchen"], ["hotel_receptionist", "Hotel receptionist", "hospitality"],
    ["housekeeping_attendant", "Housekeeping attendant", "hospitality"], ["tour_guide", "Tour guide", "hospitality"],
  ]],
  ["NGOs, community work and communications", [], [
    ["programme_assistant", "Programme assistant", "community"], ["field_officer", "Field officer", "community"],
    ["monitoring_evaluation_officer", "Monitoring and evaluation", "data"], ["social_worker", "Social worker", "community"],
    ["community_health_worker", "Community health worker", "health"], ["communications_officer", "Communications officer", "communications"],
    ["digital_marketing_assistant", "Digital marketing assistant", "communications"],
  ]],
  ["Domestic, cleaning and security work", ["domestic_worker", "cleaner", "security_guard"], []],
];

export const ZIMBABWE_JOB_GROUPS = groups.map(([title, existingIds, newRoles]) => ({
  title,
  ids: [...existingIds, ...newRoles.map(([id]) => id)],
}));

export const ZIMBABWE_TARGET_JOBS = groups.flatMap(([, , roles]) => roles.map(([id, title, profile]) => ({
  id, title,
  tasks: profiles[profile][0].map((_, index) => profile + "_task_" + (index + 1)),
  skills: profiles[profile][1].map((_, index) => profile + "_skill_" + (index + 1)),
})));

export const ZIMBABWE_TASK_LABELS = Object.fromEntries(Object.entries(profiles).flatMap(([profile, [tasks]]) =>
  tasks.map((title, index) => [profile + "_task_" + (index + 1), title])));
export const ZIMBABWE_SKILL_LABELS = Object.fromEntries(Object.entries(profiles).flatMap(([profile, [, skills]]) =>
  skills.map((title, index) => [profile + "_skill_" + (index + 1), title])));
