export const DEFAULT_THANK_YOU_TEMPLATE = `[Greeting]

Thank you so much for celebrating #TheSweetUnion with us! 💍✨

Having you there — and feeling your love, prayers, and warmth — meant the absolute world to us. We are so grateful to have you in our lives as we begin this new chapter together.

With all our love and gratitude,
Adun & Uche 🤍`;

const ROTATING_GREETINGS = [
  "Dear [Guest Name],",
  "Hi [Guest Name]!",
  "Hello [Guest Name],",
  "Dearest [Guest Name],",
];

export function renderThankYouTemplate(
  template: string,
  guest: { leadName?: string; spouseName?: string; hasSpouse?: boolean },
): string {
  const leadName = (guest.leadName || "").trim() || "Friend";
  const firstName = leadName.split(/\s+/)[0] || leadName;
  const hasSpouse = Boolean(guest.hasSpouse && guest.spouseName?.trim());
  const fullGuestName = hasSpouse ? `${leadName} & ${guest.spouseName!.trim()}` : leadName;

  const greeting = ROTATING_GREETINGS[Math.floor(Math.random() * ROTATING_GREETINGS.length)].replace(
    /\[Guest Name\]/gi,
    fullGuestName,
  );

  let text = (template || DEFAULT_THANK_YOU_TEMPLATE).trim();

  if (/\[Greeting[^\]]*\]/i.test(text) || /\{Greeting[^\}]*\}/i.test(text)) {
    text = text.replace(/\[Greeting[^\]]*\]/gi, greeting).replace(/\{Greeting[^\}]*\}/gi, greeting);
  }

  const replacements: Record<string, string> = {
    "Guest Name": fullGuestName,
    guest_name: fullGuestName,
    guestName: fullGuestName,
    "First Name": firstName,
    first_name: firstName,
    firstName: firstName,
  };

  for (const [key, val] of Object.entries(replacements)) {
    text = text
      .replace(new RegExp(`\\[${key}\\]`, "gi"), val)
      .replace(new RegExp(`\\{${key}\\}`, "gi"), val);
  }

  return text;
}
