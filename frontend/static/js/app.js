
const API = "/api";

const openCartButton = document.getElementById("open-cart");
const floatingCartButton = document.getElementById("floating-cart");
const closeCartButton = document.getElementById("close-cart");

const cartDrawer = document.getElementById("cart-drawer");
const cartOverlay = document.getElementById("cart-overlay");

const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

const cartCount = document.getElementById("cart-count");
const floatingCartCount = document.getElementById("floating-cart-count");

const checkoutButton = document.getElementById("checkout-button");

const customerNameInput = document.getElementById("customer-name");
const orderNotesInput = document.getElementById("order-notes");

let produtos = [];
let carrinho = [];
let enviandoPedido = false;


// =========================================
// FORMATAÇÃO
// =========================================

function formatarMoeda(valor) {
    return valor.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}


// =========================================
// ABRIR E FECHAR CARRINHO
// =========================================

function abrirCarrinho() {
    cartDrawer.classList.add("is-open");
    cartOverlay.classList.add("is-open");
    cartDrawer.setAttribute("aria-hidden", "false");
}

function fecharCarrinho() {
    cartDrawer.classList.remove("is-open");
    cartOverlay.classList.remove("is-open");
    cartDrawer.setAttribute("aria-hidden", "true");
}

openCartButton.addEventListener("click", abrirCarrinho);
floatingCartButton.addEventListener("click", abrirCarrinho);
closeCartButton.addEventListener("click", fecharCarrinho);
cartOverlay.addEventListener("click", fecharCarrinho);


// =========================================
// CARREGAR PRODUTOS DO BANCO
// =========================================

async function carregarProdutos() {
    try {
        const resposta = await fetch(`${API}/products`);

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar os produtos.");
        }

        produtos = await resposta.json();

        document.querySelectorAll(".product-card").forEach(card => {
            const botao = card.querySelector(".add-button");

            if (!botao) return;

            const id = Number(botao.dataset.productId);
            const produto = produtos.find(item => item.id === id);

            if (!produto) {
                card.hidden = true;
                return;
            }

            card.hidden = false;

            const nome = card.querySelector("h4");
            const descricao = card.querySelector(".product-info p");
            const preco = card.querySelector(".product-footer strong");

            if (nome) nome.textContent = produto.name;
            if (descricao) descricao.textContent = produto.description;
            if (preco) preco.textContent = formatarMoeda(produto.price);
        });

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível carregar o cardápio. Atualize a página.");
    }
}


// =========================================
// ADICIONAR PRODUTOS
// =========================================

document.querySelectorAll(".add-button").forEach(botao => {
    botao.addEventListener("click", () => {
        const id = Number(botao.dataset.productId);
        const produto = produtos.find(item => item.id === id);

        if (!produto) return;

        const existente = carrinho.find(item => item.id === id);

        if (existente) {
            existente.quantidade++;
        } else {
            carrinho.push({
                ...produto,
                quantidade: 1
            });
        }

        atualizarCarrinho();

        const textoOriginal = botao.textContent;
        botao.textContent = "✓ Adicionado";

        setTimeout(() => {
            botao.textContent = textoOriginal;
        }, 900);
    });
});


// =========================================
// QUANTIDADES E REMOÇÃO
// =========================================

function alterarQuantidade(id, operacao) {
    const item = carrinho.find(produto => produto.id === id);

    if (!item) return;

    if (operacao === "aumentar") item.quantidade++;
    if (operacao === "diminuir") item.quantidade--;

    if (item.quantidade <= 0) {
        carrinho = carrinho.filter(produto => produto.id !== id);
    }

    atualizarCarrinho();
}

function removerProduto(id) {
    carrinho = carrinho.filter(item => item.id !== id);
    atualizarCarrinho();
}


// =========================================
// RENDERIZAR CARRINHO
// =========================================

function renderizarCarrinho() {
    cartItems.replaceChildren();

    if (carrinho.length === 0) {
        const mensagem = document.createElement("p");
        mensagem.textContent = "Seu carrinho está vazio.";
        cartItems.appendChild(mensagem);
        return;
    }

    carrinho.forEach(item => {
        const elemento = document.createElement("div");
        elemento.className = "cart-item";
        elemento.dataset.productId = item.id;

        const info = document.createElement("div");
        info.className = "cart-item-info";

        const nome = document.createElement("strong");
        nome.textContent = item.name;

        const preco = document.createElement("span");
        preco.textContent = formatarMoeda(item.price);

        info.append(nome, preco);

        const controles = document.createElement("div");
        controles.className = "cart-item-controls";

        const diminuir = document.createElement("button");
        diminuir.type = "button";
        diminuir.textContent = "-";
        diminuir.dataset.action = "diminuir";

        const quantidade = document.createElement("span");
        quantidade.textContent = item.quantidade;

        const aumentar = document.createElement("button");
        aumentar.type = "button";
        aumentar.textContent = "+";
        aumentar.dataset.action = "aumentar";

        const remover = document.createElement("button");
        remover.type = "button";
        remover.textContent = "Remover";
        remover.dataset.action = "remover";

        controles.append(diminuir, quantidade, aumentar, remover);
        elemento.append(info, controles);

        cartItems.appendChild(elemento);
    });
}


// =========================================
// ATUALIZAR TOTAIS
// =========================================

function atualizarCarrinho() {
    const quantidade = carrinho.reduce(
        (total, item) => total + item.quantidade,
        0
    );

    const totalCentavos = carrinho.reduce(
        (total, item) => total + item.price_cents * item.quantidade,
        0
    );

    cartCount.textContent = quantidade;
    floatingCartCount.textContent = quantidade;
    cartTotal.textContent = formatarMoeda(totalCentavos / 100);

    checkoutButton.disabled = quantidade === 0 || enviandoPedido;

    floatingCartButton.classList.toggle("has-items", quantidade > 0);
    openCartButton.classList.toggle("has-items", quantidade > 0);

    renderizarCarrinho();
}


// =========================================
// EVENTOS DO CARRINHO
// =========================================

cartItems.addEventListener("click", event => {
    const botao = event.target.closest("button");

    if (!botao) return;

    const elemento = botao.closest(".cart-item");

    if (!elemento) return;

    const id = Number(elemento.dataset.productId);
    const acao = botao.dataset.action;

    if (acao === "aumentar") alterarQuantidade(id, "aumentar");
    if (acao === "diminuir") alterarQuantidade(id, "diminuir");
    if (acao === "remover") removerProduto(id);
});


// =========================================
// ENVIAR PEDIDO AO BACKEND
// =========================================


function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

async function finalizarPedido() {
    if (carrinho.length === 0 || enviandoPedido) return;

    const nome = customerNameInput.value.trim();
    const observacoes = orderNotesInput.value.trim();

    if (!nome) {
        alert("Informe seu nome para finalizar o pedido.");
        customerNameInput.focus();
        return;
    }

    const itensPedido = carrinho.map(item => ({ ...item }));

    // Abre a janela durante o clique para permitir a visualização.
    const janelaComprovante = window.open("", "_blank");

    enviandoPedido = true;
    checkoutButton.textContent = "Enviando pedido...";
    atualizarCarrinho();

    const pedido = {
        customer_name: nome,
        notes: observacoes,
        items: itensPedido.map(item => ({
            product_id: item.id,
            quantity: item.quantidade
        }))
    };

    try {
        const resposta = await fetch(`${API}/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(pedido)
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                resultado.error || "Falha ao registrar pedido."
            );
        }

        const numeroPedido = resultado.order.id;
        const totalPedido = resultado.order.total;

        const linhasProdutos = itensPedido.map(item => `
            <tr>
                <td>${escaparHTML(item.name)}</td>
                <td>${item.quantidade}</td>
                <td>${formatarMoeda(item.price_cents / 100)}</td>
                <td>${formatarMoeda(
                    (item.price_cents * item.quantidade) / 100
                )}</td>
            </tr>
        `).join("");

        if (janelaComprovante && !janelaComprovante.closed) {
            janelaComprovante.document.open();
            janelaComprovante.document.write(`
                <!DOCTYPE html>
                <html lang="pt-BR">
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1">
                    <title>Pedido #${numeroPedido} - Conde Sucos</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            max-width: 420px;
                            margin: 30px auto;
                            padding: 20px;
                            color: #222;
                        }

                        h1, h2, p {
                            text-align: center;
                        }

                        h1 { color: #173C62; }

                        table {
                            width: 100%;
                            border-collapse: collapse;
                            margin: 20px 0;
                            font-size: 13px;
                        }

                        th, td {
                            padding: 9px 4px;
                            border-bottom: 1px solid #ddd;
                            text-align: left;
                        }

                        .total {
                            font-size: 20px;
                            font-weight: bold;
                            text-align: right;
                        }

                        .observacoes {
                            padding: 12px;
                            background: #f3f3f3;
                            border-radius: 6px;
                        }

                        .imprimir {
                            display: block;
                            width: 100%;
                            padding: 13px;
                            margin-top: 25px;
                            background: #C92332;
                            color: white;
                            border: 0;
                            border-radius: 7px;
                            font-weight: bold;
                            cursor: pointer;
                        }

                        @media print {
                            .imprimir { display: none; }
                            body { margin: 0; }
                        }
                    </style>
                </head>
                <body>
                    <h1>CONDE SUCOS</h1>
                    <p>Comprovante de pedido</p>

                    <hr>

                    <p><strong>Pedido #${numeroPedido}</strong></p>
                    <p>Data: ${new Date().toLocaleString("pt-BR")}</p>
                    <p>Cliente: ${escaparHTML(nome)}</p>

                    <table>
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>Qtd.</th>
                                <th>Unit.</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${linhasProdutos}
                        </tbody>
                    </table>

                    <p class="total">
                        Total: ${formatarMoeda(totalPedido)}
                    </p>

                    ${observacoes ? `
                        <div class="observacoes">
                            <strong>Observações:</strong><br>
                            ${escaparHTML(observacoes)}
                        </div>
                    ` : ""}

                    <p>Pagamento no estabelecimento.</p>

                    <button class="imprimir" onclick="window.print()">
                        Imprimir pedido
                    </button>
                </body>
                </html>
            `);
            janelaComprovante.document.close();
        }

        carrinho = [];
        customerNameInput.value = "";
        orderNotesInput.value = "";

        atualizarCarrinho();
        fecharCarrinho();

        alert(
            `Pedido #${numeroPedido} recebido com sucesso!\n` +
            `Total: ${formatarMoeda(totalPedido)}`
        );

    } catch (erro) {
        if (janelaComprovante && !janelaComprovante.closed) {
            janelaComprovante.close();
        }

        alert(erro.message);
        console.error(erro);

    } finally {
        enviandoPedido = false;
        checkoutButton.textContent = "Finalizar pedido";
        atualizarCarrinho();
    }
}


checkoutButton.addEventListener("click", finalizarPedido);


// =========================================
// INICIALIZAÇÃO
// =========================================

atualizarCarrinho();
carregarProdutos();
