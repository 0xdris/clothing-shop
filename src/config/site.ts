// Site details shown in the footer. Change them here and every page picks them up.
//
// TODO(owner): fill in the shop's real name and contact details before launch.
// Contact fields left empty are simply not shown, so customers never see a made-up
// number or address.

export const SITE = {
  // TODO(owner): the shop's public name.
  shopName: "Shop",

  // TODO(owner): WhatsApp number in international format, e.g. "+234 801 234 5678".
  whatsappNumber: "",

  // TODO(owner): the email customers can write to.
  email: "",

  // TODO(owner, optional): Instagram handle without the @, e.g. "yourshop".
  instagramHandle: "",

  // Delivery rules, in Lagos time. These describe the rules that src/lib/cutoffs.ts
  // enforces. If the seller changes her days, change both places.
  deliveryDays: ["Wednesday", "Saturday"],
  paymentCutoffs: [
    { forDelivery: "Wednesday", day: "Tuesday", time: "11:59pm" },
    { forDelivery: "Saturday", day: "Friday", time: "11:59pm" },
  ],
  timezoneLabel: "Lagos time",
} as const;

// wa.me links need digits only: "+234 801 234 5678" becomes "2348012345678".
export const whatsappLink = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;
