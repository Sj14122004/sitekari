/** Sample content. Everything here can be edited or deleted from /admin. */
const day = 24 * 60 * 60_000;
const base = new Date("2026-12-01T06:00:00Z").getTime();

const template = (index: number, slug: string, name: string, category: string, price: number, featured: boolean, description: string, features: string[]) => ({
  slug, name, category, price, featured, description, features,
  image: `/images/templates/${slug}-1.webp`,
  screenshots: [1, 2, 3].map((n) => `/images/templates/${slug}-${n}.webp`),
  previewUrl: `/demo/${slug}`,
  createdAt: new Date(base + index * day),
});

export const templates = [
  template(0, "shutter-photographer", "Shutter", "Photographer", 2999, true, "A dark, picture-first site for photographers. Your shoots fill the page and one button lets people check your dates.",
    ["Photo wall on the home page", "Galleries for weddings, portraits and products", "Booking enquiry form", "WhatsApp button", "Works on phones, tablets and computers"]),
  template(1, "mirror-salon", "Mirror", "Salon", 3499, false, "A soft, calm design for salons and beauty studios, with services, prices and bookings easy to find.",
    ["Service list with prices", "Stylist profiles", "Appointment request form", "Opening hours and map", "Works on phones, tablets and computers"]),
  template(2, "barbell-gym", "Barbell", "Gym", 3999, true, "Bold and direct, for gyms and fitness studios. Classes, trainers and memberships are one tap away.",
    ["Weekly class timetable", "Trainer profiles", "Membership plans", "Trial booking form", "Works on phones, tablets and computers"]),
  template(3, "steady-clinic", "Steady", "Clinic", 4499, false, "A clean, reassuring site for clinics and doctors. Patients can see timings and ask for an appointment quickly.",
    ["Doctor profiles and timings", "Treatment pages", "Appointment request form", "Map and tap-to-call number", "Works on phones, tablets and computers"]),
  template(4, "thali-restaurant", "Thali", "Restaurant", 4999, true, "A warm design for restaurants and cafes, with the menu up front and a simple way to book a table.",
    ["Menu with sections and prices", "Table booking form", "Photo gallery", "Opening hours and map", "Works on phones, tablets and computers"]),
  template(5, "chalk-school", "Chalk", "School", 6999, false, "Friendly and well organised, for schools and pre-schools. Parents find admissions, classes and dates without searching.",
    ["Admissions page with enquiry form", "Pages for each stage", "Notice board and calendar", "Campus photo gallery", "Works on phones, tablets and computers"]),
  template(6, "keystone-estate", "Keystone", "Real Estate", 7999, false, "A listing site for property agents and builders, with clear details for each home and a visit request on every page.",
    ["Property listings with photos", "Filter by type, area and budget", "Visit request form on every listing", "Agent profile and contact details", "Works on phones, tablets and computers"]),
  template(7, "drape-store", "Drape", "Clothing Store", 9999, true, "An online store for clothing and accessories, with large product photos and a short checkout.",
    ["Product pages with sizes and stock", "Cart and online payment", "Admin panel for products and orders", "Order emails", "Works on phones, tablets and computers"]),
];

const comparison = (values: string[]) =>
  ["Pages", "Works on phones", "Contact form", "Revision rounds", "Basic SEO", "WhatsApp button", "Online store", "Online payments", "Admin panel"]
    .map((label, index) => ({ label, value: values[index] }));

export const plans = [
  {
    slug: "basic", name: "Basic", price: 4999, order: 1, popular: false, summary: "A small site to get your business online.",
    features: ["Up to 3 pages", "Mobile friendly", "Contact form", "1 revision"],
    comparison: comparison(["Up to 3", "Yes", "Yes", "1", "No", "No", "No", "No", "No"]),
  },
  {
    slug: "standard", name: "Standard", price: 9999, order: 2, popular: true, summary: "More pages, and easier for new customers to find and message you.",
    features: ["Up to 7 pages", "Mobile friendly", "Contact form", "Basic SEO", "WhatsApp button", "3 revisions"],
    comparison: comparison(["Up to 7", "Yes", "Yes", "3", "Yes", "Yes", "No", "No", "No"]),
  },
  {
    slug: "premium", name: "Premium", price: 19999, order: 3, popular: false, summary: "An online store you can run yourself.",
    features: ["Online store", "Online payments", "Admin panel", "Everything in Standard", "5 revisions"],
    comparison: comparison(["As many as your store needs", "Yes", "Yes", "5", "Yes", "Yes", "Yes", "Yes", "Yes"]),
  },
];

const project = (index: number, slug: string, title: string, businessType: string, category: string, description: string) => ({
  title, businessType, category, description, isSample: true,
  image: `/images/portfolio/${slug}-1.webp`, liveUrl: `/demo/${slug}`, createdAt: new Date(base + index * day),
});
export const portfolio = [
  project(0, "window-seat-travel", "Window Seat", "Travel agency", "Business Website", "Trips, prices and a planner's phone number on one short page, made for people who browse in the evening."),
  project(1, "margin-coaching", "Margin Classes", "Coaching centre", "Website Redesign", "An older site rebuilt so parents see batches, timings and the demo class first."),
  project(2, "lamp-interiors", "Studio Lamp", "Interior designer", "Portfolio Website", "A quiet layout where finished rooms take up most of the screen."),
  project(3, "molar-dental", "Molar Dental Care", "Dental clinic", "Landing Page", "One page that explains treatments and fees, then asks for a booking."),
  project(4, "taana-sarees", "Taana", "Saree shop", "Online Store", "A store for handwoven sarees, with the weaver's name on every product."),
  project(5, "crumb-bakery", "Crumb", "Bakery", "Business Website", "Opening hours, today's bakes and cake orders for a neighbourhood bakery."),
];

export const reviews = [1, 2, 3].map((n) => ({
  name: "Customer name", business: "Business name, city", isPlaceholder: true, createdAt: new Date(base - n * day),
  text: [
    "This is where a customer's own words will go. Replace it with a real review once you have permission to share it.",
    "Sample text only. A good review mentions what the customer needed and how the finished website helped them.",
    "Sample text only. Add the customer's name and business here so that visitors know who is speaking.",
  ][n - 1],
}));
