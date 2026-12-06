import type { Alignment, Borders, Cell, Fill, Font, Worksheet } from 'exceljs'
import { CONFIG } from '@/config'
import { DATA_EXTENSO, HORARIO } from '@/lib/evento'
import type { ConfirmacaoSalva } from '@/lib/store'
import { slug } from '@/lib/texto'

/** Um convidado que confirmou presença, com os nomes de quem vem junto */
export type GrupoConvidado = { convidado: string; acompanhantes: string[] }

/** Só quem respondeu "vou", em ordem alfabética (fica fácil achar o nome na porta) */
export function gruposConfirmados(confirmacoes: ConfirmacaoSalva[]): GrupoConvidado[] {
  return confirmacoes
    .filter((c) => c.status === 'sim')
    .map((c) => ({
      convidado: `${c.nome} ${c.sobrenome}`.replace(/\s+/g, ' ').trim(),
      acompanhantes: c.dependentes.map((d) => d.nome.replace(/\s+/g, ' ').trim() || 'Acompanhante sem nome'),
    }))
    .sort((a, b) => a.convidado.localeCompare(b.convidado, 'pt-BR', { sensitivity: 'base' }))
}

/* ---------------- visual (mesmas cores do convite) ---------------- */

const COR = {
  rosa: 'FFB0585F',
  rosaEscuro: 'FF96484F',
  blush50: 'FFFDF3F1',
  blush100: 'FFF9E3E0',
  blush200: 'FFF2CBC7',
  ameixa: 'FF4F3A31',
  dourado: 'FF8A6A35',
  cinza: 'FFA0928C',
  branco: 'FFFFFFFF',
}

const FONTE = 'Calibri'
const fundo = (argb: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const fonte = (f: Partial<Font>): Partial<Font> => ({ name: FONTE, size: 11, color: { argb: COR.ameixa }, ...f })
const linha = (argb: string, style: 'thin' | 'medium' = 'thin') => ({ style, color: { argb } })

function estilo(cell: Cell, s: { font?: Partial<Font>; fill?: Fill; alignment?: Partial<Alignment>; border?: Partial<Borders> }) {
  if (s.font) cell.font = s.font
  if (s.fill) cell.fill = s.fill
  if (s.alignment) cell.alignment = s.alignment
  if (s.border) cell.border = s.border
}

/** Linha de título ocupando as 4 colunas */
function faixa(ws: Worksheet, linhaN: number, texto: string, altura: number, font: Partial<Font>) {
  ws.mergeCells(linhaN, 1, linhaN, 4)
  ws.getCell(linhaN, 1).value = texto
  for (let col = 1; col <= 4; col++) {
    estilo(ws.getCell(linhaN, col), { font, fill: fundo(COR.blush50), alignment: { horizontal: 'center', vertical: 'middle' } })
  }
  ws.getRow(linhaN).height = altura
}

const larguraPara = (textos: string[], min: number, max: number) =>
  Math.min(max, Math.max(min, ...textos.map((t) => t.length + 6)))

/* ---------------- planilha ---------------- */

const CABECALHO = 5

/** Monta o .xlsx dos confirmados (sem baixar) */
export async function gerarPlanilhaConvidados(confirmacoes: ConfirmacaoSalva[]) {
  const grupos = gruposConfirmados(confirmacoes)
  const pessoas = grupos.reduce((s, g) => s + 1 + g.acompanhantes.length, 0)
  const acompanhantes = pessoas - grupos.length

  // a biblioteca é grande: só baixa quando alguém pede a planilha
  const mod = await import('exceljs')
  const { Workbook } = (mod as unknown as { default?: typeof mod }).default ?? mod

  const wb = new Workbook()
  wb.creator = `Chá da ${CONFIG.bebe}`
  wb.title = `Convidados confirmados — Chá de bebê da ${CONFIG.bebe}`
  wb.created = new Date()

  const ws = wb.addWorksheet('Convidados', {
    views: [{ state: 'frozen', ySplit: CABECALHO, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: `${CABECALHO}:${CABECALHO}`,
      margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: `&C&8&K${COR.cinza.slice(2)}Página &P de &N` },
  })

  ws.columns = [
    { key: 'n', width: 6 },
    { key: 'convidado', width: larguraPara(grupos.map((g) => g.convidado).concat('Convidado(a)'), 30, 48) },
    { key: 'acompanhantes', width: larguraPara(grupos.flatMap((g) => g.acompanhantes).concat('Acompanhantes'), 30, 48) },
    { key: 'pessoas', width: 11 },
  ]

  // ---- topo
  faixa(ws, 1, `Chá de Bebê da ${CONFIG.bebe}`, 44, { name: 'Georgia', size: 22, italic: true, color: { argb: COR.rosaEscuro } })
  faixa(ws, 2, `${DATA_EXTENSO} · ${HORARIO} · ${CONFIG.local.nome}`, 20, fonte({ size: 10.5, color: { argb: COR.dourado } }))
  faixa(
    ws,
    3,
    `${grupos.length} ${grupos.length === 1 ? 'convite confirmado' : 'convites confirmados'}  ·  ` +
      `${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'} no total` +
      (acompanhantes ? ` (${acompanhantes} ${acompanhantes === 1 ? 'acompanhante' : 'acompanhantes'})` : ''),
    24,
    fonte({ bold: true }),
  )
  for (let col = 1; col <= 4; col++) ws.getCell(3, col).border = { bottom: linha(COR.blush200) }
  ws.getRow(4).height = 10

  // ---- cabeçalho da tabela
  const cab = ws.getRow(CABECALHO)
  cab.values = ['Nº', 'Convidado(a)', 'Acompanhantes', 'Pessoas']
  cab.height = 26
  cab.eachCell((cell, col) =>
    estilo(cell, {
      font: fonte({ bold: true, color: { argb: COR.branco } }),
      fill: fundo(COR.rosa),
      alignment: { vertical: 'middle', horizontal: col === 1 || col === 4 ? 'center' : 'left', indent: col === 2 || col === 3 ? 1 : 0 },
    }),
  )

  // ---- um bloco por convidado, com os acompanhantes logo ao lado
  let r = CABECALHO + 1
  grupos.forEach((g, i) => {
    const altura = Math.max(1, g.acompanhantes.length)
    const ini = r
    const fim = r + altura - 1
    const cor = fundo(i % 2 === 0 ? COR.branco : COR.blush50)

    ws.getCell(ini, 1).value = i + 1
    ws.getCell(ini, 2).value = g.convidado
    ws.getCell(ini, 4).value = 1 + g.acompanhantes.length
    if (g.acompanhantes.length) g.acompanhantes.forEach((a, k) => (ws.getCell(ini + k, 3).value = a))
    else ws.getCell(ini, 3).value = 'sem acompanhante'

    if (altura > 1) for (const col of [1, 2, 4]) ws.mergeCells(ini, col, fim, col)

    for (let lin = ini; lin <= fim; lin++) {
      ws.getRow(lin).height = 22
      const ultima = lin === fim
      const base = (extra?: Partial<Borders>): Partial<Borders> => ({
        ...(ultima ? { bottom: linha(COR.blush200) } : {}),
        ...extra,
      })
      estilo(ws.getCell(lin, 1), {
        font: fonte({ color: { argb: COR.cinza } }),
        fill: cor,
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: base(),
      })
      estilo(ws.getCell(lin, 2), {
        font: fonte({ bold: true }),
        fill: cor,
        alignment: { vertical: 'middle', indent: 1, wrapText: true },
        border: base(),
      })
      estilo(ws.getCell(lin, 3), {
        font: g.acompanhantes.length ? fonte({}) : fonte({ italic: true, color: { argb: COR.cinza } }),
        fill: cor,
        alignment: { vertical: 'middle', indent: 1, wrapText: true },
        border: base({
          left: linha(COR.blush200),
          ...(ultima ? {} : { bottom: linha(COR.blush100) }),
        }),
      })
      estilo(ws.getCell(lin, 4), {
        font: fonte({ bold: true, color: { argb: COR.rosa } }),
        fill: cor,
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: base({ left: linha(COR.blush200) }),
      })
    }
    r = fim + 1
  })

  if (!grupos.length) {
    faixa(ws, r, 'Ainda ninguém confirmou presença.', 30, fonte({ italic: true, color: { argb: COR.cinza } }))
    r++
  }

  // ---- total
  ws.mergeCells(r, 1, r, 3)
  ws.getCell(r, 1).value = 'Total de pessoas'
  ws.getCell(r, 4).value = grupos.length ? { formula: `SUM(D${CABECALHO + 1}:D${r - 1})`, result: pessoas } : 0
  ws.getRow(r).height = 28
  for (let col = 1; col <= 4; col++) {
    estilo(ws.getCell(r, col), {
      font: fonte({ bold: true, size: 12, color: { argb: COR.rosaEscuro } }),
      fill: fundo(COR.blush100),
      alignment: { horizontal: col === 4 ? 'center' : 'right', vertical: 'middle', indent: col === 4 ? 0 : 1 },
      border: { top: linha(COR.rosa, 'medium'), bottom: linha(COR.blush200) },
    })
  }

  // ---- rodapé
  const agora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())
  ws.mergeCells(r + 2, 1, r + 2, 4)
  const nota = ws.getCell(r + 2, 1)
  nota.value = `Lista gerada em ${agora.replace(',', ' às')} pelo painel do convite.`
  estilo(nota, { font: fonte({ size: 9, italic: true, color: { argb: COR.cinza } }), alignment: { horizontal: 'center' } })

  ws.pageSetup.printArea = `A1:D${r + 2}`

  const arquivo = new Blob([await wb.xlsx.writeBuffer()], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  return { arquivo, nome: `convidados-${slug(`cha da ${CONFIG.bebe}`)}.xlsx`, convites: grupos.length, pessoas }
}

/** Gera a planilha dos confirmados e baixa no aparelho */
export async function baixarPlanilhaConvidados(confirmacoes: ConfirmacaoSalva[]) {
  const { arquivo, nome, convites, pessoas } = await gerarPlanilhaConvidados(confirmacoes)
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return { convites, pessoas }
}
