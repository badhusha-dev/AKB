export const restaurant = {
  name: 'AKB Shawarma Spot',
  phone: '917530073703',
  location: 'Hameempuram 3rd Street',
  weekendHours: 'Call to confirm weekend hours',
  // Set to a short offer to show a promotional strip above the navigation.
  promotion: '',
  // Optional paths to the original printed menus, relative to public/.
  posters: { singles: '', combos: '' },
}

export const categories = ['All', 'Shawarma', 'Burgers', 'Sandwiches', 'Fries', 'Chicken', 'Combos']

function dish(id, name, price, category, description) {
  return { id, name, price, category, description, image: `/images/${id}.webp` }
}

export const dishes = [
  dish('fcshawarma', 'Fried Chicken Shawarma', 60, 'Shawarma', 'Crispy fried chicken and fresh crunch in a toasted wrap.'),
  dish('burger', 'Fried Chicken Burger', 90, 'Burgers', 'Golden fried chicken, crisp lettuce and sauce in a soft bun.'),
  dish('loaded', 'Loaded Fries', 150, 'Fries', 'Golden fries piled with chicken bites and a generous drizzle of sauce.'),
  dish('sandwich', 'Fried Chicken Sandwich', 80, 'Sandwiches', 'Fried chicken between slices of golden, grill-toasted bread.'),
  dish('lays', "Lay's Shawarma", 60, 'Shawarma', "A chicken wrap with the extra crunch of Lay’s potato chips."),
  dish('fries', 'French Fries', 49, 'Fries', 'Crisp golden fries with a light sprinkle of salt.'),
  dish('popcorn', 'Fried Chicken Popcorn', 100, 'Chicken', 'Bite-sized pieces of chicken with a crisp golden coating.'),
]

const dishesById = Object.fromEntries(dishes.map(item => [item.id, item]))

function combo(number, price, contents) {
  const parts = Object.entries(contents).map(([id, count]) => ({
    name: dishesById[id].name, count,
  }))
  const description = parts.map(({ count, name }) => count > 1 ? `${count} × ${name}` : name).join(' · ')
  return { ...dish('combo-' + number, 'Combo ' + number, price, 'Combos', description), parts }
}

export const combos = [
  combo(1, 249, { fcshawarma: 1, burger: 1, lays: 1, sandwich: 1 }),
  combo(2, 259, { burger: 1, fcshawarma: 1, loaded: 1 }),
  combo(3, 199, { fcshawarma: 3, lays: 1 }),
  combo(4, 309, { burger: 1, sandwich: 1, fcshawarma: 1, popcorn: 1 }),
  combo(5, 169, { fries: 1, sandwich: 1, fcshawarma: 1 }),
  combo(6, 269, { burger: 2, fcshawarma: 2 }),
  combo(7, 349, { loaded: 1, sandwich: 2, fcshawarma: 1 }),
  combo(8, 289, { fcshawarma: 1, popcorn: 1, loaded: 1 }),
  combo(9, 249, { fcshawarma: 2, popcorn: 1, lays: 1 }),
  combo(10, 159, { fcshawarma: 2, lays: 1 }),
]

export const menu = [...dishes, ...combos]
export const lowestComboPrice = Math.min(...combos.map(item => item.price))
export const whatsapp = 'https://wa.me/' + restaurant.phone
export const money = n => '₹' + n
