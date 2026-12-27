import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupProductVariants, variantsForProduct } from './productVariants.js'

const shirt = (id, color, brand = 'Urbanvique', category = 'Fashion') => ({ id, name: `Urbanvique Formal Shirt - ${color}`, brand, category, price: id * 100 })

test('groups colors while retaining the IDs and prices of each variant', () => {
  const products = [shirt(1, 'White'), shirt(2, 'Black'), shirt(3, 'Pink')]
  const groups = groupProductVariants(products)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].name, 'Urbanvique Formal Shirt')
  assert.deepEqual(groups[0].variants.map(p => [p.id, p.price]), [[1, 100], [2, 200], [3, 300]])
  assert.deepEqual(variantsForProduct(products, 2).map(p => p.id), [1, 2, 3])
})

test('does not merge ambiguous colors, different brands, categories or names without a color suffix', () => {
  const products = [shirt(1, 'White'), shirt(2, 'White'), shirt(3, 'Black'), shirt(4, 'Pink', 'Other'), shirt(5, 'Green', 'Urbanvique', 'Sports'), { id: 6, name: 'Blue Jeans', category: 'Fashion' }]
  assert.equal(groupProductVariants(products).length, 6)
})
