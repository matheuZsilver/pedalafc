const $ = (seletor) => document.querySelector(seletor);
const NOMES_TIMES = ["A", "B", "C", "D"];

// ---------- dados (ficam salvos no navegador) ----------
let gerente = "Matheus";
let jogadores = ["Matheus", "Lucas", "Rafael", "Bruno", "Diego",
                 "Felipe", "Gustavo", "Vinicius", "Thiago", "André"];
try {
  const salvo = JSON.parse(localStorage.getItem("pedalaFC"));
  if (salvo) ({ gerente, jogadores } = salvo);
} catch (e) { /* sem armazenamento: usa o padrão */ }

let pagos = []; // nomes de quem já pagou
try {
  pagos = JSON.parse(localStorage.getItem("pedalaFC")).pagos || [];
} catch (e) {}

let goleiros = []; // no máximo um nome por time
let modo = "sorteio";
let quantidade = 2;
let times = [jogadores.slice(0, Math.ceil(jogadores.length / 2)),
             jogadores.slice(Math.ceil(jogadores.length / 2))];
let fora = null; // índice do time que está de fora

// ---------- lógica ----------
// Fisher-Yates: embaralha sem favorecer ninguém
function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// distribui um por vez: a diferença entre times é de no máximo 1 jogador
function dividir(lista, n) {
  const resultado = Array.from({ length: n }, () => []);
  lista.forEach((nome, i) => resultado[i % n].push(nome));
  return resultado;
}

// quem pagou é sorteado primeiro e preenche os times A e B (começam jogando)
function dividirComPrioridade(n) {
  const fila = [
    ...embaralhar(jogadores.filter((j) => pagos.includes(j))),
    ...embaralhar(jogadores.filter((j) => !pagos.includes(j)))
  ];
  const vagas = dividir(jogadores, n).map((t) => t.length);
  const resultado = vagas.map(() => []);
  for (let inicio = 0; inicio < n; inicio += 2) {
    const dupla = [inicio, inicio + 1].filter((t) => t < n);
    while (dupla.some((t) => resultado[t].length < vagas[t])) {
      for (const t of dupla) {
        if (resultado[t].length < vagas[t]) resultado[t].push(fila.shift());
      }
    }
  }
  return resultado;
}

function sortear() {
  if (jogadores.length < quantidade) {
    avisar(`Cadastre pelo menos ${quantidade} jogadores (botão ⚙).`);
    return;
  }
  avisar("");
  if (modo === "tirar") {
    if (times.length < 3) return avisar("Para tirar um time, escolha 3 ou 4 times.");
    // sai o time com mais gente devendo (empate: sorteio)
    const devendo = times.map((t) => t.filter((j) => !pagos.includes(j)).length);
    const maior = Math.max(...devendo);
    fora = embaralhar(devendo.map((d, i) => (d === maior ? i : -1)).filter((i) => i >= 0))[0];
  } else {
    times = dividirComPrioridade(quantidade);
    goleiros = [];
    fora = null;
  }
  desenhar();
}

function moverJogador(time, posicao) {
  const [nome] = times[time].splice(posicao, 1);
  times[(time + 1) % times.length].push(nome);
  desenhar();
}

// marca ou desmarca; o goleiro anterior do time sai
function marcarGoleiro(t, nome) {
  const jaEra = goleiros.includes(nome);
  goleiros = goleiros.filter((g) => !times[t].includes(g));
  if (!jaEra) goleiros.push(nome);
  desenhar();
}

// ---------- tela ----------
function avisar(texto) { $("#aviso").textContent = texto; }

function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function desenhar() {
  const textos = {
    manual:  ["🏆 Dividir Times Manualmente", "Quantos times?"],
    sorteio: ["🏆 Sortear Quantidade de Times", "Quantos times deseja sortear?"],
    tirar:   ["🏆 Tirar Time", "Quantos times na pelada?"]
  };
  [$("#titulo").textContent, $("#pergunta").textContent] = textos[modo];
  $("#sortear").textContent = modo === "tirar" ? "🎲 Sortear quem sai" : "🎲 Sortear Times";
  $("#sortear").hidden = modo === "manual";
  $("#nomeGerente").textContent = gerente;
  desenharLista();
  goleiros = times.map((t) => t.find((j) => goleiros.includes(j))).filter(Boolean);

  $("#times").replaceChildren(...times.map((lista, t) => {
    const card = criar("article", "", "time");
    const titulo = criar("h3", `👕 Time ${NOMES_TIMES[t]}`);
    titulo.append(criar("small", fora === t ? "de fora" : `${lista.length} jogadores`));

    const ul = criar("ul");
    lista.forEach((nome, p) => {
      const goleiro = goleiros.includes(nome);
      const li = criar("li", "", pagos.includes(nome) ? "" : "devendo");
      li.append(criar("span", `${goleiro ? "🧤" : "👤"} ${nome}`));
      if (modo !== "tirar") {
        const botao = criar("button", "Trocar ⇄");
        botao.onclick = () => moverJogador(t, p);
        const luva = criar("button", "🧤", goleiro ? "luva ativo" : "luva");
        luva.title = goleiro ? "Tirar do gol" : "Marcar como goleiro";
        luva.setAttribute("aria-label", `${luva.title}: ${nome}`);
        luva.setAttribute("aria-pressed", goleiro);
        luva.onclick = () => marcarGoleiro(t, nome);
        const acoes = criar("div", "", "acoes");
        acoes.append(luva, botao);
        li.append(acoes);
      }
      ul.append(li);
    });
    card.append(titulo, ul);

    if (modo === "tirar" && times.length > 2) {
      const botao = criar("button", fora === t ? "Voltar pro jogo" : "Tirar time", "remover");
      botao.onclick = () => { fora = fora === t ? null : t; desenhar(); };
      card.append(botao);
    }
    if (fora === t) card.style.opacity = .4;
    return card;
  }));
}

function marcarAtivo(botoes, escolhido) {
  botoes.forEach((b) => b.classList.toggle("ativo", b === escolhido));
}

// ---------- adicionar e remover jogador ----------
function salvar() {
  try { localStorage.setItem("pedalaFC", JSON.stringify({ gerente, jogadores, pagos })); } catch (e) {}
}

function desenharLista() {
  $("#listaJogadores").replaceChildren(...jogadores.map((nome, i) => {
    const li = criar("li", nome, pagos.includes(nome) ? "" : "devendo");
    const botao = criar("button", "×");
    botao.setAttribute("aria-label", `Remover ${nome}`);
    botao.onclick = () => removerJogador(i);
    li.append(botao);
    return li;
  }));
}

function removerJogador(i) {
  const [nome] = jogadores.splice(i, 1);
  for (const time of times) {
    const posicao = time.indexOf(nome);
    if (posicao >= 0) { time.splice(posicao, 1); break; }
  }
  pagos = pagos.filter((p) => p !== nome);
  salvar();
  avisar(`${nome} foi removido.`);
  desenhar();
}

$("#novoJogador").onsubmit = (evento) => {
  evento.preventDefault(); // não recarrega a página
  const campo = $("#campoNome");
  const nome = campo.value.trim();
  if (!nome) return avisar("Digite o nome do jogador.");
  if (jogadores.some((j) => j.toLowerCase() === nome.toLowerCase())) {
    return avisar(`${nome} já está na lista.`);
  }
  jogadores.push(nome);
  // entra no time com menos gente
  times.reduce((menor, time) => (time.length < menor.length ? time : menor)).push(nome);
  salvar();
  avisar(`${nome} foi adicionado.`);
  campo.value = "";
  campo.focus();
  desenhar();
};

// ---------- eventos ----------
const botoesModo = document.querySelectorAll("[data-modo]");
botoesModo.forEach((botao) => botao.onclick = () => {
  modo = botao.dataset.modo;
  fora = null;
  marcarAtivo(botoesModo, botao);
  avisar(modo === "tirar" && times.length < 3 ? "Para tirar um time, escolha 3 ou 4 times." : "");
  desenhar();
});

const botoesQtd = document.querySelectorAll("[data-qtd]");
botoesQtd.forEach((botao) => botao.onclick = () => {
  quantidade = Number(botao.dataset.qtd);
  marcarAtivo(botoesQtd, botao);
  times = dividir(times.flat(), quantidade);
  goleiros = [];
  fora = null;
  avisar("");
  desenhar();
});

$("#sortear").onclick = sortear;

// clicar no nome do gerente ou na engrenagem abre a área dele
$(".gerente").onclick = () => {
  $("#pagamentos").replaceChildren(...jogadores.map((nome) => {
    const linha = criar("label");
    const caixa = criar("input");
    caixa.type = "checkbox";
    caixa.value = nome;
    caixa.checked = pagos.includes(nome);
    linha.append(caixa, nome);
    return linha;
  }));
  $("#campoGerente").value = gerente;
  $("#campoJogadores").value = jogadores.join("\n");
  $("#config").returnValue = "";
  $("#config").showModal();
};

$("#config").onclose = () => {
  if ($("#config").returnValue !== "salvar") return;
  gerente = $("#campoGerente").value.trim() || "Gerente";
  jogadores = $("#campoJogadores").value.split("\n").map((n) => n.trim()).filter(Boolean);
  jogadores = [...new Set(jogadores)];
  pagos = [...document.querySelectorAll("#pagamentos input:checked")]
    .map((c) => c.value).filter((n) => jogadores.includes(n));
  // só refaz os times se a lista de jogadores mudou
  const atuais = times.flat();
  if (atuais.length !== jogadores.length || !jogadores.every((j) => atuais.includes(j))) {
    times = dividir(jogadores, quantidade);
    goleiros = [];
  }
  fora = null;
  salvar();
  avisar("");
  desenhar();
};

desenhar();
