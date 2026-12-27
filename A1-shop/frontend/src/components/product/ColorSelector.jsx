import { colorInfo } from '../../utils/productVariants'

export default function ColorSelector({ variants, selectedId, onSelect }) {
  if (variants.length < 2) return null
  return (
    <div className="mb-6" aria-label="Available colors">
      <p className="text-sm font-bold text-gray-700 mb-2">Color: {colorInfo(variants.find(variant => variant.id === selectedId))?.color}</p>
      <div className="flex flex-wrap gap-2">
        {variants.map(variant => (
          <button key={variant.id} type="button" aria-pressed={variant.id === selectedId} onClick={() => onSelect(variant)}
            className={`px-3 py-2 text-sm rounded-lg border font-semibold ${variant.id === selectedId ? 'border-orange-500 text-orange-700 bg-orange-50' : 'border-gray-300 text-gray-700 hover:border-orange-400'}`}>
            {colorInfo(variant)?.color}
          </button>
        ))}
      </div>
    </div>
  )
}
