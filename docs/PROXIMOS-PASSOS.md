# Svgify: projeto criado

**Data:** 04/12/2026
**Nome:** Svgify
**Repo:** `~/dev/svgify` → https://github.com/icaromol/svgify
**Company:** Svgify (`e14a9d4b`) no Paperclip

---

## O que já está de pé

### Verificação do nome

```
svgify.com     TOMADO (à venda, squatter — posicionado como "vector conversion / design SaaS")
svgify.app     LIVRE
svgify.io      LIVRE
svgify.dev     LIVRE
svgify.org     LIVRE
npm "svgify"   tomado por um transform do browserify de 2013 (v0.0.0, morto)
GitHub        25 repos, o maior com 29★ — nenhum concorrente real
```

**Colisão: baixa.** O único `svgify` relevante é `Schniz/svgify` (29★, "service to
threshold-svg your images") — mesma área, mas projeto pequeno e sem produto comercial.

### Repositório

Criado do `~/dev/_Template` com a overlay `typescript-vite`:

```
TypeScript + Vite + Vitest + Playwright + Biome + pnpm
CSP e security headers com teste
check-licenses.mjs     → CI falha em dependência de licença não permitida
check-dist.mjs         → CI falha se o build tiver analytics ou tracking
gitleaks no pre-commit
```

**O `check-dist.mjs` é especialmente útil aqui:** um produto que vende privacidade não
pode ter um pixel de tracking no bundle. O template já barra isso no CI.

Commit inicial: `b265a55`.

### Company no Paperclip

```
Conexão:    Verboo (openai-compatible, gateway code.verboo.ai) — status: connected
Modelos:    deepseek-v4-pro (raciocínio) · deepseek-v4.1-flash-1017 (execução)
```

9 agentes, todos `paused` de propósito:

| agente | modelo |
|---|---|
| coordenador | deepseek-v4-pro |
| pm | deepseek-v4-pro |
| estrategista | deepseek-v4-pro |
| revisor | deepseek-v4-pro |
| dev | flash |
| dev-testes | flash |
| git | flash |
| landing-page | flash |
| design-instalador | flash |

Skill de regras: `projeto-regras-open-source` (repo é público, exige i18n e release-please).

---

## Próximos passos, em ordem

### 1. Publicar o repo no GitHub (5 min)

O repo existe localmente com remote configurado, mas **nunca foi enviado**.

```bash
cd ~/dev/svgify && gh repo create icaromol/svgify --public --source=. --push
```

Sem isso o CI não roda e os agentes não conseguem trabalhar no remoto.

### 2. Ligar o time e definir a primeira issue (30 min)

O caminho que faz sentido:

**Issue 1 — "Integrar Inkvec WASM e ter a página funcionando"**

Escopo mínimo, sem features:
- `pnpm add` do pacote WASM (ou copiar `pkg/` do build)
- upload de PNG/JPG
- chamada `trace_rgba_json`
- preview lado a lado
- botão de download

**O que NÃO entra:** lote, conta, cobrança, editor, histórico.

### 3. Deploy na Vercel (1 h)

O build é estático — Vite gera `dist/`, a Vercel serve. Pontos de atenção:

- **WASM precisa de `Content-Type: application/wasm`** — a Vercel acerta por padrão, mas
  vale conferir no `vercel.json`
- **Headers de cache** para o `.wasm` (é imutável por versão)
- **CSP** já vem do template — o `security-headers.ts` precisa permitir `wasm-unsafe-eval`

```json
// vercel.json
{
  "headers": [
    {
      "source": "/assets/(.*).wasm",
      "headers": [
        { "key": "Content-Type", "value": "application/wasm" },
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}
```

### 4. Domínio: `svgify.app` (US$12/ano)

Você disse que compra depois — concordo. Primeiro na Vercel com `svgify.vercel.app`,
depois aponta o domínio. Não bloqueia nada.

**Quando comprar:** assim que a página funcionar. Domínio próprio muda a percepção de
"projeto de fim de semana" para "produto".

### 5. As páginas que rankeiam (depois do deploy)

O dado da pesquisa de SEO: **nome de domínio não rankeia, arquitetura de página sim.**
Canva e Adobe ganham com slug (`/features/svg-converter`).

Então depois da home, o plano é:

```
/                     → "Convert PNG to SVG in your browser"
/png-to-svg           → página da palavra (40.500/mês)
/vectorize-logo       → CPC US$3,91, maior intenção comercial
/svg-converter        → 33.100/mês
/image-to-svg         → 6.600/mês
/vs/pngtosvg          → comparação honesta com o incumbente
```

---

## O que mudou na estratégia desde o começo

Registro para não esquecermos:

| o que eu dizia | o que é verdade |
|---|---|
| `image to svg converter` = 50.000/mês | **1.600/mês**. O 50k era a família inteira |
| "grátis + privado não existe" | **pngtosvg.com existe desde 2018, 13,5M visitantes** |
| "domínio exato rankeia" | Google **demota** EMD (`exactMatchDomainDemotion`) |
| "o Inkvec faz shape fitting" | faz em **logo real** (133 primitivas), não em sintético |
| "o Inkvec tem ΔE ruim, é problema" | ΔE é corrigível; **1.000 nós não é** — 14/31 vs 0/31 editáveis |

**O argumento de venda que sobrou, e é o mais forte:**

> O arquivo abre no Illustrator com dezenas de nós, não milhares.

Isso é medido, é verificável, e o pngtosvg.com não promete.

---

## Risco declarado

O incumbente tem 8 anos, 13,5M de visitantes, 4,7/5 em 8.480 avaliações, editor de
paleta, camadas para Cricut e marcas de registro.

**A aposta é:** existe espaço para um que produz arquivo editável de verdade, mesmo com
menos features. Se em 60 dias ninguém pedir lote ou API, a resposta é não e o custo foi
de duas semanas.
