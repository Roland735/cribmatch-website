import { CV_TEMPLATES } from "./cvBuilderConfig.js";
import { CV_FLOW_V3_JSON } from "./cvWhatsAppFlowV3.js";

export function makeCvWhatsAppFlowV4(previewImage) {
  const flow = structuredClone(CV_FLOW_V3_JSON);
  for (const screen of flow.screens) {
    screen.data.template = { type: "string", __example__: "elegant" };
    const footer = screen.layout.children[0].children.at(-1);
    footer["on-click-action"].payload.template = "${data.template}";
  }

  flow.routing_model = { TEMPLATE: ["GOAL"], ...flow.routing_model };
  flow.screens.unshift({
    id: "TEMPLATE",
    title: "Choose your template",
    data: {},
    layout: {
      type: "SingleColumnLayout",
      children: [{
        type: "Form",
        name: "template_form",
        children: [
          { type: "TextBody", text: "Choose how your CV will look before adding your details." },
          {
            type: "RadioButtonsGroup",
            name: "template",
            label: "CV designs",
            required: true,
            "media-size": "large",
            "data-source": CV_TEMPLATES.map(({ id, title, description }) => ({
              id, title, description, image: previewImage(id), "alt-text": title + " CV preview",
            })),
          },
          {
            type: "Footer",
            label: "Use this template",
            "on-click-action": { name: "navigate", next: { type: "screen", name: "GOAL" }, payload: { template: "${form.template}" } },
          },
        ],
      }],
    },
  });
  return flow;
}
