// ====== Configuração ======
// Endereço da API (backend Spring Boot). Se mudar a porta no application.properties, mude aqui também.
const API_URL = "http://localhost:8081/api";

// Estado da tela
const estado = {
  itens: [],          // itens exibidos na tabela
  editandoId: null,   // id do item em edição (null = cadastrando novo)
};

const $ = (id) => document.getElementById(id);

// ====== Comunicação com a API (apenas HTTP via fetch) ======
async function requisicao(caminho, opcoes = {}) {
  const config = { ...opcoes };
  if (config.body) {
    config.headers = { "Content-Type": "application/json" };
  }

  let resposta;
  try {
    resposta = await fetch(API_URL + caminho, config);
  } catch (e) {
    // fetch só falha assim quando não consegue falar com o servidor
    throw {
      tipo: "rede",
      mensagem: "Não foi possível conectar à API (" + API_URL + "). Verifique se o backend está rodando.",
    };
  }

  // 204 e respostas vazias não têm corpo
  const texto = await resposta.text();
  let dados = null;
  if (texto) {
    try { dados = JSON.parse(texto); } catch (e) { dados = null; }
  }

  if (!resposta.ok) {
    throw {
      tipo: "http",
      status: resposta.status,
      mensagem: (dados && dados.mensagem) || "Erro " + resposta.status + " ao falar com a API.",
      erros: (dados && dados.erros) || null,
    };
  }
  return dados;
}

// ====== Mensagens e erros na tela ======
let temporizador = null;

function mostrarMensagem(texto, tipo) {
  const caixa = $("mensagem");
  caixa.textContent = texto;
  caixa.className = "mensagem " + (tipo === "ok" ? "ok-msg" : "erro-msg");
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caixa.classList.add("oculto"), 6000);
}

function limparErrosCampos(ids) {
  ids.forEach((id) => {
    const campo = $(id);
    if (campo) campo.classList.remove("invalido");
    const aviso = $("erro-" + id);
    if (aviso) aviso.textContent = "";
  });
}

const CAMPOS_ITEM = ["nome", "raridade", "preco", "nivelMinimo", "categoria"];

// Mostra cada mensagem de validação do backend embaixo do campo correspondente
function mostrarErrosCampos(erros, mapa) {
  const naoMapeados = [];
  Object.keys(erros).forEach((campo) => {
    const idCampo = mapa[campo];
    if (idCampo && $("erro-" + idCampo)) {
      $("erro-" + idCampo).textContent = erros[campo];
      $(idCampo).classList.add("invalido");
    } else {
      naoMapeados.push(erros[campo]);
    }
  });
  return naoMapeados;
}

function tratarErro(e, mapaCampos) {
  if (e && e.tipo === "http" && e.status === 400 && e.erros) {
    const extras = mostrarErrosCampos(e.erros, mapaCampos || {});
    mostrarMensagem("Corrija os campos destacados. " + extras.join(" "), "erro");
  } else if (e && e.mensagem) {
    mostrarMensagem(e.mensagem, "erro");
  } else {
    console.error(e);
    mostrarMensagem("Ocorreu um erro inesperado. Tente novamente.", "erro");
  }
}

// Desabilita o botão durante a requisição (evita cliques duplos e dá feedback)
async function comBotaoOcupado(botao, textoOcupado, acao) {
  const textoOriginal = botao.textContent;
  botao.disabled = true;
  botao.textContent = textoOcupado;
  try {
    await acao();
  } finally {
    botao.disabled = false;
    botao.textContent = textoOriginal;
  }
}

// ====== Categorias ======
async function carregarCategorias() {
  try {
    const categorias = await requisicao("/categorias");
    preencherSelectCategorias(categorias);
    renderizarCategorias(categorias);
  } catch (e) {
    $("categoria").innerHTML = '<option value="">Não foi possível carregar</option>';
    tratarErro(e);
  }
}

function preencherSelectCategorias(categorias) {
  const select = $("categoria");
  const selecionada = select.value;
  select.innerHTML = "";

  const padrao = document.createElement("option");
  padrao.value = "";
  padrao.textContent = "Selecione...";
  select.appendChild(padrao);

  categorias.forEach((c) => {
    const opcao = document.createElement("option");
    opcao.value = c.id;
    opcao.textContent = c.nome;
    select.appendChild(opcao);
  });
  select.value = selecionada; // mantém a escolha atual, se ainda existir
}

function renderizarCategorias(categorias) {
  const lista = $("lista-categorias");
  lista.innerHTML = "";
  if (categorias.length === 0) {
    const vazio = document.createElement("li");
    vazio.textContent = "Nenhuma categoria cadastrada.";
    lista.appendChild(vazio);
    return;
  }
  categorias.forEach((c) => {
    const li = document.createElement("li");
    const nome = document.createElement("span");
    nome.textContent = c.nome;

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "perigo";
    botao.textContent = "✕";
    botao.title = "Excluir categoria";
    botao.addEventListener("click", () => excluirCategoria(c));

    li.append(nome, botao);
    lista.appendChild(li);
  });
}

async function adicionarCategoria(evento) {
  evento.preventDefault();
  limparErrosCampos(["nome-categoria"]);
  const nome = $("nome-categoria").value.trim();

  await comBotaoOcupado($("btn-add-categoria"), "Salvando...", async () => {
    try {
      await requisicao("/categorias", { method: "POST", body: JSON.stringify({ nome }) });
      $("nome-categoria").value = "";
      mostrarMensagem("Categoria adicionada!", "ok");
      await carregarCategorias();
    } catch (e) {
      tratarErro(e, { nome: "nome-categoria" });
    }
  });
}

async function excluirCategoria(categoria) {
  if (!confirm("Excluir a categoria '" + categoria.nome + "'?")) return;
  try {
    await requisicao("/categorias/" + categoria.id, { method: "DELETE" });
    mostrarMensagem("Categoria excluída.", "ok");
    await carregarCategorias();
  } catch (e) {
    tratarErro(e); // ex: 409 quando ainda há itens vinculados
  }
}

// ====== Itens: listagem ======
async function carregarItens() {
  const termo = $("busca").value.trim();
  const caminho = termo ? "/itens?nome=" + encodeURIComponent(termo) : "/itens";
  try {
    estado.itens = await requisicao(caminho);
    renderizarItens();
  } catch (e) {
    estado.itens = [];
    renderizarItens();
    tratarErro(e);
  }
}

function celula(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function renderizarItens() {
  const corpo = $("tabela-itens");
  corpo.innerHTML = "";

  if (estado.itens.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "vazio";
    td.textContent = "Nenhum item encontrado.";
    tr.appendChild(td);
    corpo.appendChild(tr);
    return;
  }

  estado.itens.forEach((item) => {
    const tr = document.createElement("tr");
    tr.appendChild(celula(item.id));
    tr.appendChild(celula(item.nome));

    const tdRaridade = document.createElement("td");
    const selo = document.createElement("span");
    selo.className = "selo rar-" + item.raridade;
    selo.textContent = item.raridade;
    tdRaridade.appendChild(selo);
    tr.appendChild(tdRaridade);

    tr.appendChild(celula(Number(item.preco).toLocaleString("pt-BR", { minimumFractionDigits: 2 })));
    tr.appendChild(celula(item.nivelMinimo ?? "-"));
    tr.appendChild(celula(item.categoria ? item.categoria.nome : "-")); // dado da tabela relacionada

    const tdAcoes = document.createElement("td");
    const grupo = document.createElement("div"); // flex dentro de uma div (e não direto no td) para não quebrar a tabela
    grupo.className = "acoes-celula";

    const editar = document.createElement("button");
    editar.type = "button";
    editar.className = "secundario pequeno";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => iniciarEdicao(item));

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "perigo pequeno";
    excluir.textContent = "Excluir";
    excluir.addEventListener("click", () => excluirItem(item));

    grupo.append(editar, excluir);
    tdAcoes.appendChild(grupo);
    tr.appendChild(tdAcoes);
    corpo.appendChild(tr);
  });
}

// ====== Itens: cadastro / edição ======
function lerFormulario() {
  const preco = $("preco").value;
  const nivel = $("nivelMinimo").value;
  const categoriaId = $("categoria").value;
  return {
    nome: $("nome").value.trim(),
    raridade: $("raridade").value || null,
    preco: preco === "" ? null : Number(preco),
    nivelMinimo: nivel === "" ? null : Number(nivel),
    categoria: categoriaId === "" ? null : { id: Number(categoriaId) },
  };
}

function limparFormulario() {
  $("form-item").reset();
  limparErrosCampos(CAMPOS_ITEM);
  estado.editandoId = null;
  $("titulo-form").textContent = "Novo item";
  $("btn-cancelar").classList.add("oculto");
}

function iniciarEdicao(item) {
  limparErrosCampos(CAMPOS_ITEM);
  estado.editandoId = item.id;
  $("nome").value = item.nome;
  $("raridade").value = item.raridade;
  $("preco").value = item.preco;
  $("nivelMinimo").value = item.nivelMinimo ?? "";
  $("categoria").value = item.categoria ? item.categoria.id : "";
  $("titulo-form").textContent = "Editando item #" + item.id;
  $("btn-cancelar").classList.remove("oculto");
  $("nome").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function salvarItem(evento) {
  evento.preventDefault();
  limparErrosCampos(CAMPOS_ITEM);

  const editando = estado.editandoId !== null;
  const caminho = editando ? "/itens/" + estado.editandoId : "/itens";
  const metodo = editando ? "PUT" : "POST";

  await comBotaoOcupado($("btn-salvar"), "Salvando...", async () => {
    try {
      await requisicao(caminho, { method: metodo, body: JSON.stringify(lerFormulario()) });
      mostrarMensagem(editando ? "Item atualizado!" : "Item cadastrado!", "ok");
      limparFormulario();
      await carregarItens();
    } catch (e) {
      // chaves do backend -> ids dos campos (aqui são iguais)
      tratarErro(e, { nome: "nome", raridade: "raridade", preco: "preco", nivelMinimo: "nivelMinimo", categoria: "categoria" });
      if (e && e.status === 404) await carregarItens(); // item foi removido por outra pessoa
    }
  });
}

async function excluirItem(item) {
  if (!confirm("Excluir o item '" + item.nome + "'?")) return;
  try {
    await requisicao("/itens/" + item.id, { method: "DELETE" });
    mostrarMensagem("Item excluído.", "ok");
    if (estado.editandoId === item.id) limparFormulario();
    await carregarItens();
  } catch (e) {
    tratarErro(e);
    if (e && e.status === 404) await carregarItens();
  }
}

// ====== Inicialização ======
let temporizadorBusca = null;

function iniciar() {
  $("form-item").addEventListener("submit", salvarItem);
  $("btn-cancelar").addEventListener("click", limparFormulario);
  $("form-categoria").addEventListener("submit", adicionarCategoria);
  $("busca").addEventListener("input", () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(carregarItens, 300); // espera o usuário parar de digitar
  });

  carregarCategorias();
  carregarItens();
}

document.addEventListener("DOMContentLoaded", iniciar);
