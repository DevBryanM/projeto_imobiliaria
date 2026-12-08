# Site Imobiliária Comercial: como editar

O site não depende de banco de dados nem de serviços pagos. Tudo o que muda no dia a dia fica em três arquivos da pasta `data/`. O jeito mais fácil de editar é pelo painel (abaixo). Também é possível alterar os arquivos à mão e publicar a pasta de novo.

## Painel administrativo (`admin.html`)

Abra `seusite.netlify.app/admin.html`. O painel não aparece no menu do site nem nos buscadores.

- **Imóveis:** lista com busca. Preço, destaque e situação mudam direto na lista. "Editar" abre o cadastro completo: dados, fotos (enviar, reordenar, escolher capa, remover), localização, valores, descrição e características. "+ Novo imóvel" cria o próximo código automaticamente; "Duplicar" copia um anúncio parecido.
- **Configurações:** nome, logotipo, WhatsApp, telefone, e-mail, endereço, horário e textos da empresa.
- **Publicar:** mostra o que mudou, permite pré-visualizar o site com as alterações e gera o pacote `.zip` para arrastar no Netlify (aba Deploys). Depois de publicar, recarregue o painel: ele reconhece a publicação e limpa o rascunho.

Como funciona: as alterações ficam guardadas como rascunho no navegador em que foram feitas, até a publicação. As fotos enviadas são reduzidas automaticamente (1600 px e 720 px). Para não perder o histórico de códigos, não apague imóveis: use a situação "Inativo".

### Publicação direta (GitHub + Netlify)

Quando `painel.json` aponta para um repositório do GitHub (`"repositorio": "usuario/nome"`), o painel pede login ("Entrar com GitHub") e o botão **Publicar no site** grava as alterações direto no repositório. O Netlify, ligado ao repositório, atualiza o site sozinho em 1 a 2 minutos. Só entra quem tem permissão de escrita no repositório. A sessão termina quando a aba é fechada.

Como entrar (forma em uso): "Entrar com chave de acesso", com uma chave fine-grained do GitHub criada em github.com/settings/personal-access-tokens/new:
- Repository access: Only select repositories → projeto_imobiliaria
- Permissions → Contents: Read and write

Com "Manter conectado neste computador" marcado, a chave fica guardada só neste navegador; o botão "Sair" apaga. Se a chave vazar ou vencer, apague-a no GitHub e crie outra.

O botão "Entrar com GitHub" só funciona depois de instalar o provedor OAuth do GitHub no Netlify (OAuth App no GitHub com callback `https://api.netlify.com/auth/done` + Client ID e secret no Netlify). Opcional.

O site é publicado pelo Netlify a partir do ramo `main`. O repositório é público porque, no plano gratuito, o Netlify só publica repositórios privados quando todas as alterações vêm de membros da conta.

Sem `painel.json` (ou com `repositorio` vazio), o painel volta ao modo de pacote: gera o `.zip` para arrastar no Netlify.

## Estrutura

```
index.html          estrutura da página (cabeçalho, área principal, rodapé)
admin.html          painel administrativo
css/admin.css       visual do painel
js/admin.js         painel: cadastro, fotos, configurações, login e publicação
painel.json         repositório do GitHub usado pelo painel (vazio = modo pacote .zip)
netlify.toml        configuração de publicação no Netlify
css/site.css        visual
js/app.js           páginas, busca, filtros, galeria e formulário
data/config.json    marca, logotipo, WhatsApp, contato, textos institucionais, categorias, regiões
data/imoveis.json   anúncios (um bloco por imóvel)
data/fotos.json     créditos das fotos ilustrativas
img/                fotos em tamanho grande (até 1600 px)
img/sm/             as mesmas fotos em 720 px, usadas nos cards
```

## Endereços das páginas

| Página | Endereço |
|---|---|
| Início | `#inicio` |
| Locação | `#locacao` |
| Venda | `#venda` |
| Lista filtrada | `#locacao?tipo=galpoes&amin=5000` (os filtros ficam no endereço e podem ser compartilhados) |
| Imóvel | `#imovel-001`, `#imovel-002`… |
| Contato | `#contato` |

Parâmetros de filtro no endereço: `tipo`, `regiao`, `bairro`, `amin`/`amax` (m²), `pmin`/`pmax` (R$), `pe` (pé-direito mínimo, em m), `vagas` e `ordem`.

## Formulário de contato (Netlify Forms)

O formulário da página Contato envia as mensagens pelo **Netlify Forms**, sem servidor próprio. O formulário oculto em `index.html` (`name="contato"`) serve para o Netlify reconhecer os campos no deploy.

- **Ativar uma vez:** no Netlify, abra o site, vá em **Forms** e clique em **Enable form detection**. Depois, faça um novo deploy.
- **Receber por e-mail:** em Forms → Form notifications, adicione o e-mail da equipe.
- As mensagens também ficam listadas em Forms → contato. Confira no Netlify o limite de envios do plano em uso.
- Se o envio falhar, o visitante vê o erro e pode tentar de novo, mandar pelo WhatsApp (se configurado) ou copiar a mensagem.

## Marca, WhatsApp e contato (`data/config.json`)

- `marca`: nome exibido no site.
- `logo`: caminho de um arquivo de logotipo, por exemplo `"img/logo.svg"`. Vazio mostra só o nome da marca.
- `whatsapp`: apenas dígitos, com 55 e DDD, por exemplo `"5511912345678"`. Vazio: os botões de contato levam ao formulário.
- `creci`: número do CRECI, mostrado no rodapé e na página de contato. Vazio: não aparece.
- `contato`: telefone, e-mail, endereço e horário. Campos vazios não aparecem no site.
- `sobre.apresentacao` e `sobre.atuacao`: textos da página Contato. Sem `atuacao`, o site monta uma frase com as categorias.
- `categorias`: incluir, remover ou renomear tipos de imóvel. O campo `id` é usado no cadastro dos imóveis (`tipo`).
- `regioes`: ordem em que as regiões aparecem nos filtros.
- `faixas_area`: opções de metragem da busca da página inicial.
- `destaques_na_home`: quantos imóveis aparecem em "Imóveis em destaque".

## Campos de cada imóvel (`data/imoveis.json`)

| Campo | Exemplo | Observação |
|---|---|---|
| `codigo` | `"013"` | Único e permanente. Nunca reutilize o código de um imóvel antigo. |
| `titulo` | `"Galpão logístico em Barueri"` | |
| `finalidade` | `"locacao"` ou `"venda"` | Define em qual página o imóvel aparece. |
| `tipo` | `"galpoes"` | Um `id` de `categorias`. |
| `cidade`, `bairro`, `regiao` | `"Barueri"`, `"Jardim Belval"`, `"Oeste da Grande SP"` | Usados nos filtros. |
| `area` | `5400` | m², só número. |
| `vagas` | `20` | `null` quando não se aplica. |
| `preco` | `98000` | Locação: valor mensal. Venda: valor total. `null` mostra "Sob consulta". |
| `condominio`, `iptu` | `3500` | Mensais. `null` quando não se aplica. |
| `pe_direito` | `"12 m livres"` | Texto livre, ou `null`. O número inicial é usado no filtro de pé-direito dos galpões. |
| `fotos` | `["foto1.jpg", "foto2.jpg"]` | A primeira é a capa. Coloque o arquivo em `img/` e uma cópia de 720 px em `img/sm/`. |
| `descricao` | texto | |
| `caracteristicas` | `[{"nome": "Docas", "valor": "8"}]` | Lista livre: qualquer característica nova entra aqui. Alguns nomes viram dado principal no card e no topo do anúncio: galpão usa pé-direito e `Docas`; terreno, `Frente` e `Zoneamento`; sala, vagas e `Andar`; loja, `Frente` e pé-direito; prédio, `Pavimentos` e vagas. |
| `localizacao` | `{"consulta": "Jardim Belval, Barueri, SP"}` | Usado no link do mapa. Espaço reservado para `lat` e `lng` no futuro. |
| `destaque` | `true` / `false` | Imóveis em destaque aparecem primeiro na página inicial e nas listagens. |
| `status` | `"disponivel"`, `"reservado"` ou `"inativo"` | `inativo` tira o anúncio do site sem apagar o cadastro. |

Operações comuns:
- **Cadastrar:** copie um bloco existente, troque o código por um novo e ajuste os campos.
- **Editar preço ou dados:** altere os valores no bloco do imóvel. O código continua o mesmo.
- **Desativar:** `"status": "inativo"`.
- **Destacar ou tirar o destaque:** `"destaque": true` ou `false`.

## Preparado para as próximas etapas

- **Mapa embutido:** cada imóvel já tem `localizacao`. Hoje o site abre a região no OpenStreetMap. Um mapa dentro da página depende de aprovação do serviço.
- **Atualização automática dos anúncios:** possível se o sistema de gestão da imobiliária exportar os imóveis (XML ou API) e um script converter para este formato.
- **Endereços sem `#`** (por exemplo `/imovel/001`) e otimização para buscadores dependem da hospedagem definitiva.

## Fotos

As fotos atuais são ilustrativas, do Wikimedia Commons, com licenças que exigem crédito. Os créditos ficam em `data/fotos.json` e aparecem sobre cada foto e no rodapé. Ao usar fotos próprias, a entrada de crédito pode ser removida.
