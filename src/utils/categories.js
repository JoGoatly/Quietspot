export const CATEGORIES = [
  { value: 'bibliothek', label: 'Bibliothek', icon: 'local_library' },
  { value: 'cafe', label: 'Café', icon: 'local_cafe' },
  { value: 'schule', label: 'Schule', icon: 'school' },
  { value: 'zuhause', label: 'Zuhause', icon: 'home' },
  { value: 'sonstiges', label: 'Sonstiges', icon: 'place' }
]

const byValue = Object.fromEntries(CATEGORIES.map(c => [c.value, c]))

export const categoryOf = (value) => byValue[value] || byValue.sonstiges
