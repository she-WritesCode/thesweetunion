import {
  defineCollection,
  defineTextField,
  defineRelationshipField,
  defineSelectField,
  defineTextareaField,
  defineDateField,
} from "@dyrected/core";

export const thankYouLogs = defineCollection({
  slug: "thank_you_logs",
  labels: { singular: "Thank You Log", plural: "Thank You Logs" },
  admin: {
    icon: "HeartHandshake",
    useAsTitle: "guestName",
    defaultColumns: [
      "guestName",
      "phone",
      "status",
      "sessionName",
      "failureReason",
      "attemptedAt",
    ],
    group: "RSVP",
  },
  detail: false,
  access: {
    read: "user != null",
    create: "user != null",
    update: "user != null",
    delete: "user != null",
  },
  fields: [
    defineTextField({
      name: "guestName",
      label: "Guest Name",
      required: true,
    }),
    defineRelationshipField({
      name: "rsvpRecord",
      label: "Guest RSVP Record",
      relationTo: "rsvp_records",
    }),
    defineTextField({
      name: "guestId",
      label: "Guest Record ID",
    }),
    defineTextField({
      name: "groupName",
      label: "Group",
    }),
    defineTextField({
      name: "phone",
      label: "Phone Number",
    }),
    defineTextField({
      name: "normalizedPhone",
      label: "Normalized Phone",
    }),
    defineTextField({
      name: "sessionName",
      label: "WhatsApp Device / Session",
    }),
    defineSelectField({
      name: "status",
      label: "Status",
      required: true,
      defaultValue: "failed",
      options: [
        { label: "Sent", value: "sent" },
        { label: "Failed", value: "failed" },
      ],
    }),
    defineTextareaField({
      name: "message",
      label: "Message Content",
    }),
    defineTextField({
      name: "failureReason",
      label: "Why It Failed",
    }),
    defineTextareaField({
      name: "possibleSolution",
      label: "Possible Solution",
    }),
    defineTextareaField({
      name: "rawError",
      label: "Technical Error Details",
    }),
    defineDateField({
      name: "attemptedAt",
      label: "Attempted At",
      required: true,
    }),
  ],
});
