import { useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Check, ClipboardPaste, Link2, LoaderCircle, Pencil, Plus, Undo2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PRESENTES, type Presente } from '@/data/presentes'
import { useRespostas } from '@/hooks/use-respostas'
import { removerLink, salvarLink, type LinkPresente } from '@/lib/store'
import { filtrarPorTexto } from '@/lib/texto'
import { loja, semLoja } from '@/lib/lojas'
import { cn } from '@/lib/utils'
import { CATEGORIA_VISUAL, fotoDoItem, iconeDoItem, Miniatura } from './gift-icon'
import { EASE_OUT } from './primitives'

type FiltroLink = 'sem' | 'com' | 'todos'

/** Pega o primeiro endereço de um texto colado ("Olha esse: https://…" → "https://…") */
function extrairLink(texto: string): string | null {
  const t = texto.trim()
  const achado = t.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? `https://${t}` : null)
  if (!achado) return null
  try {
    const u = new URL(achado.replace(/[),.;!]+$/, ''))
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** "R$ 1.234,56" → 1234.56 · vazio → 0 (mantém o preço da lista) */
function lerPreco(texto: string): number | null {
  const t = texto.replace(/[^\d,.]/g, '')
  if (!t) return 0
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? Math.round(n * 100) / 100 : null
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: v % 1 ? 2 : 0 })

export function AbaLinks({ busca }: { busca: string }) {
  const { links } = useRespostas()
  const [filtro, setFiltro] = useState<FiltroLink>('sem')
  const [editando, setEditando] = useState<string | null>(null)

  const contagem = useMemo(() => {
    const com = PRESENTES.filter((p) => links[p.id]?.link || p.link).length
    return { com, sem: PRESENTES.length - com, todos: PRESENTES.length }
  }, [links])

  // a lista não pula enquanto a pessoa edita: o item aberto continua visível mesmo que mude de grupo
  const lista = useMemo(
    () =>
      filtrarPorTexto(PRESENTES, busca, (p) => `${p.nome} ${p.desc ?? ''} ${p.cat}`).filter(
        (p) => p.id === editando || filtro === 'todos' || (filtro === 'com') === !!(links[p.id]?.link || p.link),
      ),
    [busca, filtro, links, editando],
  )

  const filtros: [FiltroLink, string, number][] = [
    ['sem', 'Sem link', contagem.sem],
    ['com', 'Com link', contagem.com],
    ['todos', 'Todos', contagem.todos],
  ]

  return (
    <>
      <div className="mt-4 rounded-3xl bg-blush-50 px-4 py-3.5 text-[15px] text-rose-ink ring-1 ring-blush-100 sm:px-5">
        <p className="flex items-start gap-2.5">
          <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Abra o produto na loja, toque em <strong className="font-semibold">compartilhar → copiar link</strong> e cole aqui. O link
            aparece na hora para os convidados, no botão “Ver na loja”.
          </span>
        </p>
      </div>

      <div role="group" aria-label="Filtrar presentes" className="mt-4 flex flex-wrap items-center gap-1.5">
        {filtros.map(([valor, rotulo, n]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={filtro === valor}
            onClick={() => setFiltro(valor)}
            className={cn(
              'h-9 cursor-pointer rounded-full px-3.5 text-sm font-medium transition-colors',
              filtro === valor ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground ring-1 ring-border hover:text-foreground',
            )}
          >
            {rotulo} <span className="ml-0.5 opacity-70 tabular-nums">{n}</span>
          </button>
        ))}
        <BarraLinks com={contagem.com} total={contagem.todos} />
      </div>

      <ul className="mt-4 divide-y divide-border/70 overflow-hidden rounded-3xl border border-border/80 bg-card shadow-soft">
        {lista.map((p) => (
          <LinhaPresente
            key={p.id}
            presente={p}
            colado={links[p.id]}
            aberto={editando === p.id}
            onAbrir={() => setEditando(p.id)}
            onFechar={() => setEditando((e) => (e === p.id ? null : e))}
          />
        ))}
        {lista.length === 0 && (
          <li className="px-4 py-10 text-center text-muted-foreground">
            {filtro === 'sem' && !busca.trim() ? 'Todos os presentes já têm link. 🎉' : 'Nada encontrado.'}
          </li>
        )}
      </ul>
    </>
  )
}

function BarraLinks({ com, total }: { com: number; total: number }) {
  const pct = total ? com / total : 0
  return (
    <div className="flex w-full items-center gap-2.5 text-xs text-muted-foreground sm:ml-auto sm:w-64" aria-label={`${com} de ${total} presentes com link`}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-blush-100">
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={false}
          animate={{ width: `${pct * 100}%` }}
          transition={{ duration: 0.6, ease: EASE_OUT }}
        />
      </div>
      <span className="tabular-nums">
        {com}/{total} com link
      </span>
    </div>
  )
}

function LinhaPresente({
  presente: p,
  colado,
  aberto,
  onAbrir,
  onFechar,
}: {
  presente: Presente
  colado?: LinkPresente
  aberto: boolean
  onAbrir: () => void
  onFechar: () => void
}) {
  const linkAtual = colado?.link || p.link
  const nomeLoja = loja(linkAtual)
  const precoAtual = colado && colado.preco > 0 ? colado.preco : p.preco
  const aprox = colado && colado.preco > 0 ? false : p.aprox
  const { tom } = CATEGORIA_VISUAL[p.cat]

  return (
    <li className={cn('px-4 py-3.5 transition-colors', aberto && 'bg-blush-50/60')}>
      <div className="flex items-center gap-3">
        <Miniatura foto={fotoDoItem(p.id)} Icone={iconeDoItem(p.nome, p.cat)} tom={tom} className="size-12 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate leading-snug font-medium">{semLoja(p.nome, loja(p.link))}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
            <span>{CATEGORIA_VISUAL[p.cat].curto}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{aprox ? `≈ R$ ${Math.round(precoAtual)}` : reais(precoAtual)}</span>
            {linkAtual ? (
              <a
                href={linkAtual}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[12px] font-medium ring-1 transition-colors',
                  colado?.link ? 'bg-success/10 text-success ring-success/25 hover:bg-success/15' : 'bg-muted text-foreground/75 ring-border hover:text-foreground',
                )}
                title={linkAtual}
              >
                {colado?.link && <Check className="size-3" aria-hidden="true" />}
                {nomeLoja}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            ) : (
              <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[12px] font-medium text-gold-ink">Sem link</span>
            )}
          </p>
        </div>
        {!aberto && (
          <Button variant={linkAtual ? 'ghost' : 'soft'} size="xs" className="shrink-0" onClick={onAbrir}>
            {linkAtual ? <Pencil /> : <Plus />} {linkAtual ? 'Trocar' : 'Colar link'}
          </Button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {aberto && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <FormLink presente={p} colado={colado} linkAtual={linkAtual} onFechar={onFechar} />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

function FormLink({
  presente: p,
  colado,
  linkAtual,
  onFechar,
}: {
  presente: Presente
  colado?: LinkPresente
  linkAtual?: string
  onFechar: () => void
}) {
  const [link, setLink] = useState(colado?.link ?? '')
  const [preco, setPreco] = useState(colado && colado.preco > 0 ? String(colado.preco).replace('.', ',') : '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState<'salvar' | 'remover' | null>(null)
  const idCampo = `link-${p.id}`

  async function colar() {
    try {
      const t = await navigator.clipboard.readText()
      const l = extrairLink(t)
      if (l) {
        setLink(l)
        setErro(null)
      } else setErro('O que está copiado não parece um link. Copie o endereço do produto e tente de novo.')
    } catch {
      document.getElementById(idCampo)?.focus()
      toast('Toque no campo e cole o link (segure e escolha “Colar”).')
    }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const l = extrairLink(link)
    if (!l) {
      setErro('Cole o endereço completo do produto (começa com https://).')
      return
    }
    const v = lerPreco(preco)
    if (v === null) {
      setErro('Preço inválido. Escreva só o valor, por exemplo 89,90.')
      return
    }
    setErro(null)
    setSalvando('salvar')
    try {
      await salvarLink(p.id, { link: l, preco: v })
      toast.success('Link salvo — já aparece na lista de presentes')
      onFechar()
    } catch (err) {
      console.error(err)
      setErro('Não foi possível salvar. Confira a internet e tente de novo.')
    } finally {
      setSalvando(null)
    }
  }

  async function remover() {
    setSalvando('remover')
    try {
      await removerLink(p.id)
      toast.success(p.link ? 'Voltou para o link original da lista' : 'Link removido')
      onFechar()
    } catch (err) {
      console.error(err)
      setErro('Não foi possível remover agora.')
    } finally {
      setSalvando(null)
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="pt-3.5 pb-1">
      <label htmlFor={idCampo} className="text-sm font-medium">
        Link do produto
      </label>
      <div className="mt-1.5 flex gap-2">
        <Input
          id={idCampo}
          type="url"
          inputMode="url"
          autoComplete="off"
          autoFocus
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const l = extrairLink(e.clipboardData.getData('text'))
            if (l) {
              e.preventDefault()
              setLink(l)
              setErro(null)
            }
          }}
          placeholder={linkAtual ?? 'https://…'}
          aria-invalid={!!erro}
          className="h-11 flex-1 rounded-2xl bg-card px-4 text-base md:text-sm"
        />
        <Button type="button" variant="outline" className="h-11" onClick={() => void colar()}>
          <ClipboardPaste /> <span className="hidden sm:inline">Colar</span>
        </Button>
      </div>

      <label className="mt-3 block">
        <span className="text-sm font-medium">
          Preço <span className="font-normal text-muted-foreground">(opcional)</span>
        </span>
        <div className="relative mt-1.5 w-40">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
          <Input
            inputMode="decimal"
            value={preco}
            onChange={(e) => setPreco(e.target.value)}
            placeholder={String(p.preco).replace('.', ',')}
            className="h-11 rounded-2xl bg-card pr-4 pl-11 text-base tabular-nums md:text-sm"
          />
        </div>
        <span className="mt-1 block text-xs text-muted-foreground">Em branco, fica o valor que já está na lista.</span>
      </label>

      {erro && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {erro}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={!!salvando || !link.trim()}>
          {salvando === 'salvar' ? <LoaderCircle className="animate-spin" /> : <Check />} Salvar link
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onFechar} disabled={!!salvando}>
          <X /> Cancelar
        </Button>
        {colado && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto hover:text-destructive" onClick={() => void remover()} disabled={!!salvando}>
            {salvando === 'remover' ? <LoaderCircle className="animate-spin" /> : <Undo2 />} {p.link ? 'Voltar ao original' : 'Remover link'}
          </Button>
        )}
      </div>
    </form>
  )
}
