export function itemData(item, quantity) {
  if (!item?.id || item.unavailable || !Number.isFinite(Number(item.price)) ||
      !Number.isInteger(quantity) || quantity < 1) return null
  return {
    item_id: item.id, item_name: item.name, item_brand: 'AKB Shawarma Spot',
    item_category: item.parts ? 'Combos' : item.category || 'Menu',
    price: Number(item.price), quantity,
    discount: Math.max(0, Number(item.list ?? item.price) - Number(item.price)),
  }
}
