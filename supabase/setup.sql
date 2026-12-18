-- NOIRA (Lumou sector demo: chocolate). Schema "noira" in "LumOU DB".
-- Run once in the Supabase SQL editor. Safe to re-run.
-- After running: Project Settings > API > Exposed schemas: add "noira".
--   products: public read of available rows; only lumoriuriya@gmail.com writes (the admin).
--   orders: anon may INSERT only (the order form); only the admin reads, updates or deletes.

create schema if not exists noira;

-- ---------- products (the bars) ----------
create table if not exists noira.products (
  slug         text primary key check (slug ~ '^[a-z0-9_-]{2,40}$'),
  sort         integer not null default 0,
  name         jsonb not null,                       -- {"en": "...", "he": "...", "ru": "...", "ar": "..."}
  taste        jsonb not null default '{}'::jsonb,
  ingredients  jsonb not null default '{}'::jsonb,
  allergens    text[] not null default '{}' check (allergens <@ array['milk', 'nuts', 'soy', 'gluten']),
  cocoa        integer not null check (cocoa between 0 and 100),
  price        numeric(6,2) not null check (price >= 0),   -- ILS, VAT included
  image        text not null default 'b1' check (char_length(image) <= 300),
  available    boolean not null default true,
  updated_at   timestamptz not null default now()
);
alter table noira.products enable row level security;

-- ---------- orders ----------
create table if not exists noira.orders (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  name         text not null check (char_length(name) between 1 and 120),
  email        text not null check (char_length(email) <= 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contents     text[] not null check (cardinality(contents) between 1 and 6),   -- product slugs, slot order
  total        numeric(7,2) not null check (total between 0 and 2000),
  method       text not null default 'pickup' check (method in ('pickup', 'delivery')),
  pickup_date  date not null check (pickup_date > current_date),
  gift_note    text check (gift_note is null or char_length(gift_note) <= 500),
  consent      boolean not null check (consent),
  lang         text check (lang is null or lang in ('he', 'en', 'ru', 'ar')),
  status       text not null default 'new' check (status in ('new', 'packed', 'done'))
);
alter table noira.orders enable row level security;

-- ---------- policies ----------
drop policy if exists "products public read" on noira.products;
create policy "products public read" on noira.products for select to anon, authenticated
  using (available or lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "products admin write" on noira.products;
create policy "products admin write" on noira.products for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

drop policy if exists "orders anon insert" on noira.orders;
create policy "orders anon insert" on noira.orders for insert to anon, authenticated with check (consent and status = 'new');
drop policy if exists "orders admin read" on noira.orders;
create policy "orders admin read" on noira.orders for select to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "orders admin update" on noira.orders;
create policy "orders admin update" on noira.orders for update to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "orders admin delete" on noira.orders;
create policy "orders admin delete" on noira.orders for delete to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- ---------- grants (RLS above decides the rows) ----------
grant usage on schema noira to anon, authenticated;
revoke all on noira.products, noira.orders from anon, authenticated;
grant select on noira.products to anon, authenticated;
grant insert, update, delete on noira.products to authenticated;
grant insert (name, email, contents, total, method, pickup_date, gift_note, consent, lang) on noira.orders to anon, authenticated;
grant select, update (status), delete on noira.orders to authenticated;

-- ---------- seed (same as data.js; only fills empty rows) ----------
insert into noira.products (slug, sort, price, cocoa, image, allergens, name, taste, ingredients) values
  ('praline-crack', 1, 46, 55, 'b1', '{milk,nuts,soy,gluten}', '{"en":"Praline Crack","he":"פרלין קראק","ru":"Пралине Крэк","ar":"برالين كراك"}', '{"en":"Hazelnut praline and feuilletine under a dark shell.","he":"פרלין אגוזי לוז ופייטין מתחת לקליפה מרירה.","ru":"Пралине из фундука и фейлетин под тёмной оболочкой.","ar":"برالين البندق والفويتين تحت قشرة داكنة."}', '{"en":"Cocoa beans, cane sugar, roasted hazelnuts, cocoa butter, whole milk powder, feuilletine (wheat flour, butter), sunflower lecithin, soy lecithin.","he":"פולי קקאו, סוכר קנים, אגוזי לוז קלויים, חמאת קקאו, אבקת חלב מלא, פייטין (קמח חיטה, חמאה), לציטין חמניות, לציטין סויה.","ru":"Какао-бобы, тростниковый сахар, обжаренный фундук, какао-масло, сухое цельное молоко, фейлетин (пшеничная мука, сливочное масло), подсолнечный лецитин, соевый лецитин.","ar":"حبوب الكاكاو، سكر القصب، بندق محمّص، زبدة الكاكاو، حليب كامل مجفف، فويتين (دقيق القمح، زبدة)، ليسيثين دوار الشمس، ليسيثين الصويا."}'),
  ('origin-70', 2, 42, 70, 'b2', '{soy}', '{"en":"Origin 70","he":"אוריג''ין 70","ru":"Ориджин 70","ar":"أوريجين 70"}', '{"en":"Single origin. Red fruit first, then a long cocoa finish.","he":"מקור אחד. פרי אדום בהתחלה, ואחריו סיום קקאו ארוך.","ru":"Одно происхождение. Сначала красные ягоды, потом долгое какао.","ar":"مصدر واحد. فاكهة حمراء أولًا، ثم نهاية كاكاو طويلة."}', '{"en":"Cocoa beans, cane sugar, cocoa butter, soy lecithin.","he":"פולי קקאו, סוכר קנים, חמאת קקאו, לציטין סויה.","ru":"Какао-бобы, тростниковый сахар, какао-масло, соевый лецитин.","ar":"حبوب الكاكاو، سكر القصب، زبدة الكاكاو، ليسيثين الصويا."}'),
  ('espresso-80', 3, 44, 80, 'b3', '{soy}', '{"en":"Espresso 80","he":"אספרסו 80","ru":"Эспрессо 80","ar":"إسبريسو 80"}', '{"en":"Dark and dry, with a pinch of ground coffee.","he":"מריר ויבש, עם קורט קפה טחון.","ru":"Тёмный и сухой, со щепоткой молотого кофе.","ar":"داكن وجاف، مع رشّة من القهوة المطحونة."}', '{"en":"Cocoa beans, cane sugar, cocoa butter, ground coffee, soy lecithin.","he":"פולי קקאו, סוכר קנים, חמאת קקאו, קפה טחון, לציטין סויה.","ru":"Какао-бобы, тростниковый сахар, какао-масло, молотый кофе, соевый лецитин.","ar":"حبوب الكاكاو، سكر القصب، زبدة الكاكاو، قهوة مطحونة، ليسيثين الصويا."}'),
  ('salted-caramel', 4, 40, 45, 'b4', '{milk,soy}', '{"en":"Salted Caramel","he":"קרמל מלוח","ru":"Солёная карамель","ar":"كراميل مملّح"}', '{"en":"Milk chocolate with burnt caramel and sea salt.","he":"שוקולד חלב עם קרמל שרוף ומלח ים.","ru":"Молочный шоколад с жжёной карамелью и морской солью.","ar":"شوكولاتة بالحليب مع كراميل محروق وملح البحر."}', '{"en":"Cane sugar, cocoa butter, whole milk powder, cocoa beans, caramel (sugar, cream), sea salt, soy lecithin.","he":"סוכר קנים, חמאת קקאו, אבקת חלב מלא, פולי קקאו, קרמל (סוכר, שמנת), מלח ים, לציטין סויה.","ru":"Тростниковый сахар, какао-масло, сухое цельное молоко, какао-бобы, карамель (сахар, сливки), морская соль, соевый лецитин.","ar":"سكر القصب، زبدة الكاكاو، حليب كامل مجفف، حبوب الكاكاو، كراميل (سكر، قشدة)، ملح البحر، ليسيثين الصويا."}'),
  ('velvet-55', 5, 38, 55, 'b5', '{milk,soy}', '{"en":"Velvet 55","he":"וולווט 55","ru":"Вельвет 55","ar":"فيلفت 55"}', '{"en":"Milk-dark and slow to melt. Vanilla in the background.","he":"חלב־מריר שנמס לאט. וניל ברקע.","ru":"Молочно-тёмный, тает медленно. Ваниль на фоне.","ar":"بين الحليب والداكن، يذوب ببطء. فانيليا في الخلفية."}', '{"en":"Cocoa beans, cane sugar, cocoa butter, whole milk powder, vanilla, soy lecithin.","he":"פולי קקאו, סוכר קנים, חמאת קקאו, אבקת חלב מלא, וניל, לציטין סויה.","ru":"Какао-бобы, тростниковый сахар, какао-масло, сухое цельное молоко, ваниль, соевый лецитин.","ar":"حبوب الكاكاو، سكر القصب، زبدة الكاكاو، حليب كامل مجفف، فانيليا، ليسيثين الصويا."}'),
  ('hazelnut-milk', 6, 40, 40, 'b6', '{milk,nuts,soy}', '{"en":"Whole Hazelnut","he":"אגוזי לוז שלמים","ru":"Цельный фундук","ar":"بندق كامل"}', '{"en":"Milk chocolate packed with whole roasted hazelnuts.","he":"שוקולד חלב מלא באגוזי לוז קלויים שלמים.","ru":"Молочный шоколад с цельным обжаренным фундуком.","ar":"شوكولاتة بالحليب مليئة بالبندق المحمّص الكامل."}', '{"en":"Cane sugar, roasted hazelnuts, cocoa butter, whole milk powder, cocoa beans, soy lecithin.","he":"סוכר קנים, אגוזי לוז קלויים, חמאת קקאו, אבקת חלב מלא, פולי קקאו, לציטין סויה.","ru":"Тростниковый сахар, обжаренный фундук, какао-масло, сухое цельное молоко, какао-бобы, соевый лецитин.","ar":"سكر القصب، بندق محمّص، زبدة الكاكاو، حليب كامل مجفف، حبوب الكاكاو، ليسيثين الصويا."}')
on conflict (slug) do nothing;

-- round 2: dedicated bar shots b1..b6 (one per bar)
update noira.products set image = v.img from (values ('praline-crack','b1'),('origin-70','b2'),('espresso-80','b3'),('salted-caramel','b4'),('velvet-55','b5'),('hazelnut-milk','b6')) as v(slug, img) where noira.products.slug = v.slug;
