import { ROLE_LIBRARY } from "./cvBuilderConfig.js";
import { CV_FLOW_V2_JSON } from "./cvWhatsAppFlowV2.js";

// Keep the existing fields and suggestions compatible with previously submitted CVs.
// The added roles can use the free-text work and skills fields on the same screens.
export const CV_FLOW_V3_JSON = structuredClone(CV_FLOW_V2_JSON);
const goalFields = CV_FLOW_V3_JSON.screens[0].layout.children[0].children;
goalFields.find(({ name }) => name === "targetRoleId")["data-source"] = ROLE_LIBRARY
  .filter(({ id }) => id !== "other")
  .map(({ id, title }) => ({ id, title }))
  .sort((a, b) => a.title.localeCompare(b.title, "en"))
  .concat({ id: "other", title: "Other" });
