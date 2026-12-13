import {
  post,
  priceFor,
  shift,
  stamp,
  type Group,
  type Shop,
  type Product,
  type Contact,
  type Unit,
  type Item,
  type Kind,
} from "./ledger.ts";

function product(
  id: string,
  name: string,
  group: Group,
  buy: number,
  wholesale: number,
  retail: number,
  minimum: number,
  unit: Unit = "kg",
): Product {
  return {
    id,
    name,
    group,
    minimum: minimum * 1000,
    unit,
    rates: { purchase: buy * 100, wholesale: wholesale * 100, retail: retail * 100 },
  };
}
export function initial(demo = true, now = stamp()): Shop {
  const products = [
    product("live", "Live chicken", "live", 225, 265, 290, 20, "birds"),
    product("whole", "Prepared chicken", "ready", 320, 365, 410, 10),
    product("breast", "Boneless breast", "cut", 490, 550, 620, 3),
    product("leg", "Leg piece", "cut", 340, 400, 460, 3),
    product("wing", "Chicken wings", "cut", 300, 360, 420, 2),
    product("thigh", "Chicken thigh", "cut", 350, 410, 480, 2),
    product("liver", "Chicken liver", "cut", 170, 210, 260, 1),
    product("head", "Chicken head", "cut", 65, 80, 100, 1),
    product("feet", "Chicken feet", "cut", 100, 130, 160, 1),
    product("goat", "Goat meat", "goat", 960, 1080, 1250, 5),
    product("goatlive", "Live goat", "liveGoat", 610, 680, 750, 0, "goats"),
  ];
  const contacts: Contact[] = [
    { id: "farm", supplier: true, name: "Hillview Poultry", prices: { live: { purchase: 22000 } } },
    { id: "farm2", supplier: true, name: "Sunleaf Farms", prices: { live: { purchase: 21500 } } },
    { id: "goats", supplier: true, name: "Valley Meat Supply", prices: { goat: { purchase: 94000 } } },
    {
      id: "cold",
      supplier: false,
      name: "Evergreen Cold Store",
      prices: { live: { wholesale: 26000 } },
    },
    {
      id: "cafe",
      supplier: false,
      name: "Juniper Kitchen",
      prices: { whole: { wholesale: 35500 }, leg: { retail: 45000 } },
    },
    { id: "market", supplier: false, name: "Pine Hill Mart", prices: { live: { wholesale: 27000 } } },
  ];
  const shop: Shop = { products, contacts, entries: [], demo, rev: 1 };
  if (!demo) return shop;
  const item = (id: string, g: number): Item => ({ id, g, n: id === "live" ? g / 2000 : 0 });
  // Historical data goes through the same invariants as user transactions.
  let previousBirds = 0,
    previousGoat = 0;
  for (let back = 29; back >= 0; back--) {
    const date = shift(now.date, -back);
    const today = back === 0;
    let i = 0;
    function add(kind: Kind, contact: string, ...items: Item[]) {
      const c = contacts.find((v) => v.id === contact);
      if (kind !== "process" && kind !== "count") {
        for (const l of items) l.price = priceFor(products.find((v) => v.id === l.id)!, c, kind);
      }
      const [h, m] = now.time.split(":").map(Number);
      const minutes = Math.floor((today ? Math.min(1100, h * 60 + m) : 1100) * (0.32 + 0.044 * i++));
      const time = [Math.floor(minutes / 60), minutes % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
      shop.entries.push(post(shop, { kind, contact, items }, { date, time }, `demo-${date}-${i}`));
    }
    const pulse = (values: number[]) => values[values.length - 1 - (back % values.length)];
    const birds = pulse([22, 28, 20, 32, 24, 19, 26, 21, 32, 22, 34, 29, 41, 36]);
    const sold = pulse([16, 20, 14, 26, 19, 22, 10, 13, 23, 15, 19, 13, 28, 24]);
    const goat = pulse([6, 7, 4, 8, 5, 6, 7, 5, 8, 4, 10, 7, 9, 8]);
    const prep = birds + (today ? 30 : 0);
    const endBirds = pulse([36, 41, 31, 39, 36, 29, 36, 45, 34, 39, 29, 36, 41, 48]);
    const endGoat = pulse([20, 19, 17, 20, 18, 16, 18, 19, 17, 20, 18, 19, 21, 23]);
    const n = prep + sold + endBirds - previousBirds;
    previousBirds = endBirds;
    add("purchase", back % 2 ? "farm2" : "farm", item("live", n * 2000));
    add("purchase", "goats", item("goat", (goat + endGoat - previousGoat) * 1000));
    const wings = birds * 50,
      liver = birds * 40,
      leg = birds * 150,
      breast = birds * 180;
    const whole = birds * 1100;
    previousGoat = endGoat;
    add(
      "process",
      "",
      item("live", prep * 2000),
      item("whole", whole + (today ? 32300 : 0)),
      item("breast", breast + (today ? 4100 : 0)),
      item("leg", leg + (today ? 3600 : 0)),
      item("wing", wings + (today ? 2900 : 0)),
      item("liver", liver + (today ? 1500 : 0)),
    );
    add("wholesale", "market", item("live", Math.floor(sold / 2) * 2000));
    add("retail", "", item("whole", whole - 8000));
    add("retail", "", item("wing", wings));
    add("retail", "", item("liver", liver));
    add("wholesale", "cafe", item("whole", 6000));
    add("retail", "", item("goat", goat * 1000 - 1500));
    add("retail", "cafe", item("leg", leg));
    add("retail", "", item("whole", 2000));
    if (today) {
      add("purchase", "farm2", item("live", 24000));
      add(
        "process",
        "",
        item("live", 24000),
        item("whole", 9000),
        item("thigh", 3500),
        item("head", 1400),
        item("feet", 1500),
        item("leg", 2600),
      );
    }
    add("retail", "", item("goat", 1500));
    add("wholesale", "cold", item("live", Math.ceil(sold / 2) * 2000));
    add("retail", "", item("breast", breast));
  }
  return shop;
}
