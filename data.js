// NOIRA: a fictional bean-to-bar chocolate maker (Lumou sector demo). No address, no phone number, no real people.
// "LumOU DB" (Supabase). The anon key is public by design; RLS lets anon read available bars and insert orders only.
window.DB = {
  url: "https://hjlxuihsfsmnypzvrpwr.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhqbHh1aWhzZnNtbnlwenZycHdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMTUwMjMsImV4cCI6MjExMTg5MTAyM30.Y1mDdNGX3MtqXDED7kO2zLrP9juIHU2zxB2YaG1a4V4",
  schema: "noira",
};

// Contact for the accessibility statement and privacy page. A placeholder is never shown.
window.SITE = { email: "hello@example.com", a11yChecked: "2026-12-18", boxPrice: 240, boxSize: 6 };
window.isPlaceholder = (s) => !s || /example|sample|placeholder|test@|הדוגמה|примерн|المثال/i.test(String(s));

// Fallback for noira.products (the site works before setup.sql is run).
const L = (en, he, ru, ar) => ({ en, he, ru, ar });
window.PRODUCTS = [
  { slug: "praline-crack", sort: 1, price: 46, cocoa: 55, image: "b1", available: true, allergens: ["milk", "nuts", "soy", "gluten"],
    name: L("Praline Crack", "פרלין קראק", "Пралине Крэк", "برالين كراك"),
    taste: L("Hazelnut praline and feuilletine under a dark shell.", "פרלין אגוזי לוז ופייטין מתחת לקליפה מרירה.", "Пралине из фундука и фейлетин под тёмной оболочкой.", "برالين البندق والفويتين تحت قشرة داكنة."),
    ingredients: L("Cocoa beans, cane sugar, roasted hazelnuts, cocoa butter, whole milk powder, feuilletine (wheat flour, butter), sunflower lecithin, soy lecithin.", "פולי קקאו, סוכר קנים, אגוזי לוז קלויים, חמאת קקאו, אבקת חלב מלא, פייטין (קמח חיטה, חמאה), לציטין חמניות, לציטין סויה.", "Какао-бобы, тростниковый сахар, обжаренный фундук, какао-масло, сухое цельное молоко, фейлетин (пшеничная мука, сливочное масло), подсолнечный лецитин, соевый лецитин.", "حبوب الكاكاو، سكر القصب، بندق محمّص، زبدة الكاكاو، حليب كامل مجفف، فويتين (دقيق القمح، زبدة)، ليسيثين دوار الشمس، ليسيثين الصويا.") },
  { slug: "origin-70", sort: 2, price: 42, cocoa: 70, image: "b2", available: true, allergens: ["soy"],
    name: L("Origin 70", "אוריג'ין 70", "Ориджин 70", "أوريجين 70"),
    taste: L("Single origin. Red fruit first, then a long cocoa finish.", "מקור אחד. פרי אדום בהתחלה, ואחריו סיום קקאו ארוך.", "Одно происхождение. Сначала красные ягоды, потом долгое какао.", "مصدر واحد. فاكهة حمراء أولًا، ثم نهاية كاكاو طويلة."),
    ingredients: L("Cocoa beans, cane sugar, cocoa butter, soy lecithin.", "פולי קקאו, סוכר קנים, חמאת קקאו, לציטין סויה.", "Какао-бобы, тростниковый сахар, какао-масло, соевый лецитин.", "حبوب الكاكاو، سكر القصب، زبدة الكاكاو، ليسيثين الصويا.") },
  { slug: "espresso-80", sort: 3, price: 44, cocoa: 80, image: "b3", available: true, allergens: ["soy"],
    name: L("Espresso 80", "אספרסו 80", "Эспрессо 80", "إسبريسو 80"),
    taste: L("Dark and dry, with a pinch of ground coffee.", "מריר ויבש, עם קורט קפה טחון.", "Тёмный и сухой, со щепоткой молотого кофе.", "داكن وجاف، مع رشّة من القهوة المطحونة."),
    ingredients: L("Cocoa beans, cane sugar, cocoa butter, ground coffee, soy lecithin.", "פולי קקאו, סוכר קנים, חמאת קקאו, קפה טחון, לציטין סויה.", "Какао-бобы, тростниковый сахар, какао-масло, молотый кофе, соевый лецитин.", "حبوب الكاكاو، سكر القصب، زبدة الكاكاو، قهوة مطحونة، ليسيثين الصويا.") },
  { slug: "salted-caramel", sort: 4, price: 40, cocoa: 45, image: "b4", available: true, allergens: ["milk", "soy"],
    name: L("Salted Caramel", "קרמל מלוח", "Солёная карамель", "كراميل مملّح"),
    taste: L("Milk chocolate with burnt caramel and sea salt.", "שוקולד חלב עם קרמל שרוף ומלח ים.", "Молочный шоколад с жжёной карамелью и морской солью.", "شوكولاتة بالحليب مع كراميل محروق وملح البحر."),
    ingredients: L("Cane sugar, cocoa butter, whole milk powder, cocoa beans, caramel (sugar, cream), sea salt, soy lecithin.", "סוכר קנים, חמאת קקאו, אבקת חלב מלא, פולי קקאו, קרמל (סוכר, שמנת), מלח ים, לציטין סויה.", "Тростниковый сахар, какао-масло, сухое цельное молоко, какао-бобы, карамель (сахар, сливки), морская соль, соевый лецитин.", "سكر القصب، زبدة الكاكاو، حليب كامل مجفف، حبوب الكاكاو، كراميل (سكر، قشدة)، ملح البحر، ليسيثين الصويا.") },
  { slug: "velvet-55", sort: 5, price: 38, cocoa: 55, image: "b5", available: true, allergens: ["milk", "soy"],
    name: L("Velvet 55", "וולווט 55", "Вельвет 55", "فيلفت 55"),
    taste: L("Milk-dark and slow to melt. Vanilla in the background.", "חלב־מריר שנמס לאט. וניל ברקע.", "Молочно-тёмный, тает медленно. Ваниль на фоне.", "بين الحليب والداكن، يذوب ببطء. فانيليا في الخلفية."),
    ingredients: L("Cocoa beans, cane sugar, cocoa butter, whole milk powder, vanilla, soy lecithin.", "פולי קקאו, סוכר קנים, חמאת קקאו, אבקת חלב מלא, וניל, לציטין סויה.", "Какао-бобы, тростниковый сахар, какао-масло, сухое цельное молоко, ваниль, соевый лецитин.", "حبوب الكاكاو، سكر القصب، زبدة الكاكاو، حليب كامل مجفف، فانيليا، ليسيثين الصويا.") },
  { slug: "hazelnut-milk", sort: 6, price: 40, cocoa: 40, image: "b6", available: true, allergens: ["milk", "nuts", "soy"],
    name: L("Whole Hazelnut", "אגוזי לוז שלמים", "Цельный фундук", "بندق كامل"),
    taste: L("Milk chocolate packed with whole roasted hazelnuts.", "שוקולד חלב מלא באגוזי לוז קלויים שלמים.", "Молочный шоколад с цельным обжаренным фундуком.", "شوكولاتة بالحليب مليئة بالبندق المحمّص الكامل."),
    ingredients: L("Cane sugar, roasted hazelnuts, cocoa butter, whole milk powder, cocoa beans, soy lecithin.", "סוכר קנים, אגוזי לוז קלויים, חמאת קקאו, אבקת חלב מלא, פולי קקאו, לציטין סויה.", "Тростниковый сахар, обжаренный фундук, какао-масло, сухое цельное молоко, какао-бобы, соевый лецитин.", "سكر القصب، بندق محمّص، زبدة الكاكاو، حليب كامل مجفف، حبوب الكاكاو، ليسيثين الصويا.") },
];

// Scroll film. Clips: 121 frames each (24 fps), packed 8 per atlas (4 x 2). film/d = 1920x1080 frames, film/m = 1080x675 (phone band, x 5-95% of the frame).
// Section 420vh desktop / 360vh phone. Timeline: hold1, k1, hold2 (callouts draw in), k2, hold3 (CTA rises).
// tone: page/chrome colour per hold (cream, praline, cocoa), interpolated through each clip.
// side: where each hold's text sits (by photo, not by language): "s" = inline start, "e" = inline end, "r" = right in every language.
// callouts: hold 2 leader lines in c2 photo pixels (1920 x 1080): [anchor on the layer, label point].
window.FILM = {
  frames: 121,
  vh: { d: 420, m: 360 },
  hold: { d: [48, 70, 70], m: [40, 60, 64] },
  tone: ["#F3E3C3", "#D9B48A", "#3A2418"],
  callouts: [
    { key: "co1", a: [935, 350], b: [700, 150] },
    { key: "co2", a: [865, 478], b: [700, 210] },
    { key: "co3", a: [790, 432], b: [700, 270] },
  ],
};
