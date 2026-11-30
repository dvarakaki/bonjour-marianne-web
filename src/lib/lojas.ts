/** Nome bonito da loja a partir do link (aparece no botão "Ver na …") */
const LOJAS: [RegExp, string][] = [
  [/mercadolivre/, 'Mercado Livre'],
  [/shp\.ee|shopee/, 'Shopee'],
  [/shein/, 'Shein'],
  [/toitoiloja/, 'Toi Toi'],
  [/(^|\.)a\.co$|amazon/, 'Amazon'],
  [/tetilookinhos/, 'Téti Lookinhos'],
  [/lojapapi/, 'Papi'],
  [/aimebabykids/, 'Aimé'],
  [/irmassampaio/, 'Irmãs Sampaio'],
  [/sipetit/, 'Si Petit'],
  [/phitobe/, 'Phitobe'],
]

export function loja(link?: string) {
  if (!link) return undefined
  try {
    const host = new URL(link).hostname.replace(/^www\./, '')
    return LOJAS.find(([re]) => re.test(host))?.[1] ?? host
  } catch {
    return 'loja'
  }
}

/** "Fralda de Boca Floral – Toi Toi" → "Fralda de Boca Floral" (a loja aparece à parte) */
export function semLoja(nome: string, nomeLoja?: string) {
  if (!nomeLoja) return nome
  const partes = nome.split(' – ')
  return partes.length > 1 && partes.at(-1)!.toLowerCase().startsWith(nomeLoja.toLowerCase().split(' ')[0])
    ? partes.slice(0, -1).join(' – ')
    : nome
}
