// Group only explicit color suffixes; never combine ambiguous duplicate colors.
const suffix = /^(.*?)\s+-\s+(black|white|red|blue|green|yellow|pink|purple|orange|brown|grey|gray|silver|gold|beige|navy|maroon|cream|ivory|teal|olive|multicolor|multi-color)$/i

export function colorInfo(product) {
  const match = product?.name?.trim().match(suffix)
  return match && match[1].trim() ? { name: match[1].trim(), color: match[2] } : null
}

export function groupProductVariants(products) {
  const candidates = new Map()
  for (const product of products) {
    const info = colorInfo(product)
    if (!info) continue
    const key = JSON.stringify([info.name.toLowerCase(), (product.brand || '').trim().toLowerCase(), (product.category || '').trim().toLowerCase()])
    if (!candidates.has(key)) candidates.set(key, [])
    candidates.get(key).push(product)
  }
  const membership = new Map()
  for (const [key, variants] of candidates) {
    const colors = variants.map(product => colorInfo(product).color.toLowerCase())
    if (variants.length < 2 || new Set(colors).size !== colors.length) continue
    const group = { key, name: colorInfo(variants[0]).name, variants }
    variants.forEach(product => membership.set(product.id, group))
  }
  const emitted = new Set()
  return products.flatMap(product => {
    const group = membership.get(product.id)
    if (!group) return [{ key: `product:${product.id}`, name: product.name, variants: [product] }]
    if (emitted.has(group.key)) return []
    emitted.add(group.key)
    return [group]
  })
}

export function variantsForProduct(products, id) {
  return groupProductVariants(products).find(group => group.variants.some(product => product.id === id))?.variants || []
}
